import { ConvexError, v } from "convex/values";
import { internalAction, internalQuery, mutation, query, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  assertGroupMember, ensureFriendship, getMembership, groupMemberIds, isGroupMember, optionalUserId, requireUser, requireUserId,
} from "./lib/access";
import { computeUserBalances, isSettled, mapToRecord, netsFromDebts, rowsToDebts, scopeRows, groupScope, simplifyByCurrency, userNetInGroup } from "./lib/balances";
import { logActivity } from "./lib/activity";
import { randomCode } from "./lib/ids";
import { findOrCreateUser, isValidEmail, normalizeEmail, publicUsers } from "./lib/users";
import { escapeHtml, layout, sendEmail, siteUrl } from "./lib/email";
import { enforceLimit } from "./lib/rateLimit";
import { groupType, splitSpec } from "./schema";
import { idempotent } from "./lib/idempotency";

const memberInput = v.object({
  userId: v.optional(v.id("users")),
  name: v.optional(v.string()),
  email: v.optional(v.string()),
});

async function coverUrl(ctx: { storage: { getUrl: (id: Id<"_storage">) => Promise<string | null> } }, g: Doc<"groups">) {
  return g.coverId ? await ctx.storage.getUrl(g.coverId) : null;
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUserId(ctx);
    const memberships = await ctx.db.query("groupMembers").withIndex("by_user", (q) => q.eq("userId", me)).collect();
    const [balances, groups] = await Promise.all([
      computeUserBalances(ctx, me),
      Promise.all(
        memberships.map(async (m) => {
          const g = await ctx.db.get(m.groupId);
          if (!g || g.deletedAt) return null;
          const [cover, memberIds] = await Promise.all([coverUrl(ctx, g), groupMemberIds(ctx, g._id)]);
          return { g, cover, memberCount: memberIds.length, archived: Boolean(m.archivedAt) };
        }),
      ),
    ]);
    return groups
      .filter((x) => x !== null)
      .map(({ g, cover, memberCount, archived }) => ({ _id: g._id, name: g.name, type: g.type, coverUrl: cover, memberCount, archived, myBalance: mapToRecord(balances.byGroup.get(g._id)), createdAt: g._creationTime }))
      .sort((a, b) => b.createdAt - a.createdAt);
  },
});

/**
 * Every group of mine with what the add-expense form needs from it: the members, the default split
 * and the last currency. Loaded once when the form opens, so picking a group in its "With" picker
 * fills in "Paid by" and the split at once instead of waiting on `get` (which also works out debts).
 */
export const listForExpense = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUserId(ctx);
    const memberships = await ctx.db.query("groupMembers").withIndex("by_user", (q) => q.eq("userId", me)).collect();
    const groups = await Promise.all(
      memberships.map(async (m) => {
        const g = await ctx.db.get(m.groupId);
        if (!g || g.deletedAt) return null;
        const members = await publicUsers(ctx, await groupMemberIds(ctx, g._id), me);
        return { _id: g._id, members, defaultSplit: g.defaultSplit ?? null, lastCurrency: g.lastCurrency ?? null };
      }),
    );
    return groups.filter((x) => x !== null);
  },
});

export const listDeleted = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUserId(ctx);
    const memberships = await ctx.db.query("groupMembers").withIndex("by_user", (q) => q.eq("userId", me)).collect();
    const out = [];
    for (const m of memberships) {
      const g = await ctx.db.get(m.groupId);
      if (!g || !g.deletedAt) continue;
      const by = g.deletedBy ? await ctx.db.get(g.deletedBy) : null;
      out.push({ _id: g._id, name: g.name, type: g.type, deletedAt: g.deletedAt, deletedByName: by?.name ?? "Someone" });
    }
    return out.sort((a, b) => b.deletedAt - a.deletedAt);
  },
});

export const get = query({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const me = await requireUserId(ctx);
    const g = await assertGroupMember(ctx, groupId, me, { allowDeleted: true });
    const [memberIds, rows, cover, mine] = await Promise.all([groupMemberIds(ctx, groupId), scopeRows(ctx, groupScope(groupId)), coverUrl(ctx, g), getMembership(ctx, groupId, me)]);
    const members = await publicUsers(ctx, memberIds, me);
    const original = rowsToDebts(rows);
    const debts = g.simplifyDebts ? simplifyByCurrency(original) : original;
    const nets = netsFromDebts(debts);
    const memberNets = Object.fromEntries(memberIds.map((id) => [id, mapToRecord(nets.get(id))]));
    return {
      _id: g._id,
      name: g.name,
      type: g.type,
      coverUrl: cover,
      simplifyDebts: g.simplifyDebts,
      defaultSplit: g.defaultSplit ?? null,
      whiteboard: g.whiteboard ?? "",
      inviteCode: g.inviteCode,
      lastCurrency: g.lastCurrency ?? null,
      deletedAt: g.deletedAt ?? null,
      archived: Boolean(mine?.archivedAt),
      createdBy: g.createdBy,
      members,
      debts,
      originalDebts: original,
      memberNets,
      myNet: mapToRecord(nets.get(me)),
    };
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    type: groupType,
    members: v.array(memberInput),
    simplifyDebts: v.optional(v.boolean()),
    clientKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    return await idempotent(ctx, me._id, args.clientKey, async () => {
    const name = args.name.trim();
    if (!name || name.length > 80) throw new ConvexError("Group name must be 1 to 80 characters");
    const groupId = await ctx.db.insert("groups", {
      name,
      type: args.type,
      simplifyDebts: args.simplifyDebts ?? false,
      inviteCode: randomCode(14),
      createdBy: me._id,
      lastCurrency: me.defaultCurrency ?? "USD",
    });
    const now = Date.now();
    await ctx.db.insert("groupMembers", { groupId, userId: me._id, joinedAt: now });
    const added: Id<"users">[] = [];
    // One id per entry of `args.members`, in order: the offline outbox maps the temp ids it gave new people from these.
    const memberIds: Id<"users">[] = [];
    for (const m of args.members) {
      const id = await resolveMember(ctx, me._id, m);
      memberIds.push(id);
      if (id === me._id || added.includes(id)) continue;
      await ctx.db.insert("groupMembers", { groupId, userId: id, joinedAt: now, addedBy: me._id });
      added.push(id);
    }
    for (const a of [me._id, ...added]) for (const b of added) if (a !== b) await ensureFriendship(ctx, a, b, me._id);
    await logActivity(ctx, { type: "group_created", actorId: me._id, groupId, payload: { name }, recipients: [me._id, ...added] });
    for (const id of added) await maybeEmailGroupInvite(ctx, groupId, id, me._id);
    return { groupId, memberIds };
    });
  },
});

async function resolveMember(ctx: Parameters<typeof findOrCreateUser>[0], me: Id<"users">, m: { userId?: Id<"users">; name?: string; email?: string }): Promise<Id<"users">> {
  if (m.userId) {
    const u = await ctx.db.get(m.userId);
    if (!u || u.deletedAt) throw new ConvexError("User not found");
    return m.userId;
  }
  const email = normalizeEmail(m.email);
  if (email && !isValidEmail(email)) throw new ConvexError(`“${email}” doesn’t look like an email`);
  return await findOrCreateUser(ctx, { name: m.name, email, invitedBy: me });
}

async function maybeEmailGroupInvite(ctx: MutationCtx, groupId: Id<"groups">, toUserId: Id<"users">, byUserId: Id<"users">) {
  const u = await ctx.db.get(toUserId);
  if (u?.isPlaceholder && u.email) {
    await enforceLimit(ctx, "inviteEmail", byUserId, "Invite");
    await ctx.scheduler.runAfter(0, internal.groups.sendGroupInviteEmail, { groupId, toUserId, byUserId });
  }
}

export const update = mutation({
  args: {
    groupId: v.id("groups"),
    name: v.optional(v.string()),
    type: v.optional(groupType),
    coverId: v.optional(v.union(v.id("_storage"), v.null())),
    simplifyDebts: v.optional(v.boolean()),
    defaultSplit: v.optional(v.union(splitSpec, v.null())),
    whiteboard: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireUserId(ctx);
    const g = await assertGroupMember(ctx, args.groupId, me);
    const patch: Partial<Doc<"groups">> = {};
    const changed: Record<string, unknown> = {};
    if (args.name !== undefined) {
      const name = args.name.trim();
      if (!name || name.length > 80) throw new ConvexError("Group name must be 1 to 80 characters");
      if (name !== g.name) { patch.name = name; changed.name = { from: g.name, to: name }; }
    }
    if (args.type !== undefined && args.type !== g.type) { patch.type = args.type; changed.type = { from: g.type, to: args.type }; }
    if (args.coverId !== undefined) {
      if (g.coverId && g.coverId !== args.coverId) await ctx.storage.delete(g.coverId);
      patch.coverId = args.coverId ?? undefined;
      changed.cover = true;
    }
    if (args.defaultSplit !== undefined) { patch.defaultSplit = args.defaultSplit ?? undefined; changed.defaultSplit = args.defaultSplit?.method ?? "equal"; }
    if (args.whiteboard !== undefined && args.whiteboard !== (g.whiteboard ?? "")) { patch.whiteboard = args.whiteboard.slice(0, 5000); changed.whiteboard = true; }
    if (args.simplifyDebts !== undefined && args.simplifyDebts !== g.simplifyDebts) {
      patch.simplifyDebts = args.simplifyDebts;
      await ctx.db.patch(g._id, patch);
      await logActivity(ctx, { type: "simplify_toggled", actorId: me, groupId: g._id, payload: { on: args.simplifyDebts, name: g.name }, scope: { groupId: g._id } });
      delete patch.simplifyDebts;
    }
    if (Object.keys(patch).length > 0) await ctx.db.patch(g._id, patch);
    if (Object.keys(changed).length > 0) {
      await logActivity(ctx, { type: "group_updated", actorId: me, groupId: g._id, payload: { changed, name: patch.name ?? g.name }, scope: { groupId: g._id } });
    }
  },
});

export const addMember = mutation({
  args: { groupId: v.id("groups"), member: memberInput, clientKey: v.optional(v.string()) },
  handler: async (ctx, { groupId, member, clientKey }) => {
    const me = await requireUserId(ctx);
    return await idempotent(ctx, me, clientKey, async () => {
    const g = await assertGroupMember(ctx, groupId, me);
    const userId = await resolveMember(ctx, me, member);
    if (await isGroupMember(ctx, groupId, userId)) throw new ConvexError("They’re already in this group");
    const existing = await groupMemberIds(ctx, groupId);
    await ctx.db.insert("groupMembers", { groupId, userId, joinedAt: Date.now(), addedBy: me });
    for (const other of existing) await ensureFriendship(ctx, other, userId, me);
    const u = await ctx.db.get(userId);
    await logActivity(ctx, { type: "member_added", actorId: me, groupId, subjectUserId: userId, payload: { name: g.name, memberName: u?.name }, scope: { groupId } });
    await maybeEmailGroupInvite(ctx, groupId, userId, me);
    return userId;
    });
  },
});

export const removeMember = mutation({
  args: { groupId: v.id("groups"), userId: v.id("users") },
  handler: async (ctx, { groupId, userId }) => {
    const me = await requireUserId(ctx);
    const g = await assertGroupMember(ctx, groupId, me);
    const m = await getMembership(ctx, groupId, userId);
    if (!m) return; // already gone: a replayed sync, or someone else removed them
    if (!isSettled(await userNetInGroup(ctx, g, userId))) throw new ConvexError("They need to be settled up in this group before being removed");
    await ctx.db.delete(m._id);
    const u = await ctx.db.get(userId);
    await logActivity(ctx, {
      type: userId === me ? "member_left" : "member_removed",
      actorId: me, groupId, subjectUserId: userId,
      payload: { name: g.name, memberName: u?.name },
      recipients: [...(await groupMemberIds(ctx, groupId)), userId],
    });
  },
});

export const remove = mutation({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const me = await requireUserId(ctx);
    const g = await assertGroupMember(ctx, groupId, me, { allowDeleted: true });
    if (g.deletedAt) return; // already deleted: a replayed sync
    await ctx.db.patch(groupId, { deletedAt: Date.now(), deletedBy: me });
    await logActivity(ctx, { type: "group_deleted", actorId: me, groupId, payload: { name: g.name }, scope: { groupId } });
  },
});

export const restore = mutation({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const me = await requireUserId(ctx);
    const g = await assertGroupMember(ctx, groupId, me, { allowDeleted: true });
    if (!g.deletedAt) return;
    await ctx.db.patch(groupId, { deletedAt: undefined, deletedBy: undefined });
    await logActivity(ctx, { type: "group_restored", actorId: me, groupId, payload: { name: g.name }, scope: { groupId } });
  },
});

/** Archive or unarchive a group for the caller alone: it leaves their lists, and its balances count as before. */
export const setArchived = mutation({
  args: { groupId: v.id("groups"), archived: v.boolean() },
  handler: async (ctx, { groupId, archived }) => {
    const me = await requireUserId(ctx);
    const m = await getMembership(ctx, groupId, me);
    if (!m) throw new ConvexError("You’re not in this group");
    if (Boolean(m.archivedAt) === archived) return; // already so: a replayed call logs nothing twice
    await ctx.db.patch(m._id, { archivedAt: archived ? Date.now() : undefined });
    // No recipients: archiving is the caller's alone, so only their feed shows it.
    await logActivity(ctx, { type: archived ? "group_archived" : "group_unarchived", actorId: me, groupId, notify: false });
  },
});

export const inviteInfo = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const g = await ctx.db.query("groups").withIndex("by_invite", (q) => q.eq("inviteCode", code)).unique();
    if (!g || g.deletedAt) return null;
    const me = await optionalUserId(ctx);
    const memberIds = await groupMemberIds(ctx, g._id);
    const creator = await ctx.db.get(g.createdBy);
    return {
      groupId: g._id,
      name: g.name,
      type: g.type,
      memberCount: memberIds.length,
      createdByName: creator?.name ?? "Someone",
      alreadyMember: me ? memberIds.includes(me) : false,
      signedIn: Boolean(me),
    };
  },
});

export const joinByCode = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const me = await requireUser(ctx);
    const g = await ctx.db.query("groups").withIndex("by_invite", (q) => q.eq("inviteCode", code)).unique();
    if (!g || g.deletedAt) throw new ConvexError("This invite link isn’t valid any more");
    if (await isGroupMember(ctx, g._id, me._id)) return g._id;
    const existing = await groupMemberIds(ctx, g._id);
    await ctx.db.insert("groupMembers", { groupId: g._id, userId: me._id, joinedAt: Date.now() });
    for (const other of existing) await ensureFriendship(ctx, other, me._id, me._id);
    await logActivity(ctx, { type: "member_added", actorId: me._id, groupId: g._id, subjectUserId: me._id, payload: { name: g.name, memberName: me.name, joined: true }, scope: { groupId: g._id } });
    return g._id;
  },
});

export const regenerateInvite = mutation({
  args: { groupId: v.id("groups") },
  handler: async (ctx, { groupId }) => {
    const me = await requireUserId(ctx);
    await assertGroupMember(ctx, groupId, me);
    const code = randomCode(14);
    await ctx.db.patch(groupId, { inviteCode: code });
    return code;
  },
});

/** The six "totals" metrics, per currency, for a month ("YYYY-MM") or all time. */
export const totals = query({
  /** `tzOffset`: the viewer's `getTimezoneOffset()` in minutes, so a month runs from their midnight, not UTC's. */
  args: { groupId: v.id("groups"), month: v.optional(v.string()), tzOffset: v.optional(v.number()) },
  handler: async (ctx, { groupId, month, tzOffset }) => {
    const me = await requireUserId(ctx);
    await assertGroupMember(ctx, groupId, me, { allowDeleted: true });
    const shift = (Number.isFinite(tzOffset) ? (tzOffset as number) : 0) * 60_000;
    let from = -Infinity, to = Infinity;
    if (month) {
      const [y, m] = month.split("-").map(Number);
      from = Date.UTC(y, m - 1, 1) + shift;
      to = Date.UTC(y, m, 1) + shift;
    }
    const expenses = await ctx.db
      .query("expenses")
      .withIndex("by_group_date", (q) => q.eq("groupId", groupId).gte("date", from === -Infinity ? 0 : from).lt("date", to === Infinity ? Number.MAX_SAFE_INTEGER : to))
      .collect();
    type Row = { groupSpending: number; youPaid: number; yourShare: number; paymentsMade: number; paymentsReceived: number; change: number };
    const per: Record<string, Row> = {};
    const row = (c: string) => (per[c] ??= { groupSpending: 0, youPaid: 0, yourShare: 0, paymentsMade: 0, paymentsReceived: 0, change: 0 });
    const months = new Set<string>();
    const live = expenses.filter((e) => !e.deletedAt);
    // Independent reads: every expense's shares at once, not one round trip per expense.
    const allShares = await Promise.all(live.map((e) => ctx.db.query("expenseShares").withIndex("by_expense", (q) => q.eq("expenseId", e._id)).collect()));
    live.forEach((e, i) => {
      const d = new Date(e.date - shift); // the viewer's wall-clock month, read through the UTC getters
      months.add(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
      const r = row(e.currency);
      const mine = allShares[i].find((s) => s.userId === me);
      if (e.isPayment) {
        if (mine) { r.paymentsMade += mine.paidMinor; r.paymentsReceived += mine.owedMinor; }
      } else {
        r.groupSpending += e.amountMinor;
        if (mine) { r.youPaid += mine.paidMinor; r.yourShare += mine.owedMinor; }
      }
    });
    for (const r of Object.values(per)) r.change = r.youPaid - r.yourShare + r.paymentsMade - r.paymentsReceived;
    return { totals: per, months: [...months].sort().reverse() };
  },
});

export const groupInviteContext = internalQuery({
  args: { groupId: v.id("groups"), toUserId: v.id("users"), byUserId: v.id("users") },
  handler: async (ctx, { groupId, toUserId, byUserId }) => {
    const g = await ctx.db.get(groupId);
    const to = await ctx.db.get(toUserId);
    const by = await ctx.db.get(byUserId);
    if (!g || !to?.email || !by) return null;
    return { toEmail: to.email, byName: by.name ?? "A friend", groupName: g.name, code: g.inviteCode };
  },
});

export const sendGroupInviteEmail = internalAction({
  args: { groupId: v.id("groups"), toUserId: v.id("users"), byUserId: v.id("users") },
  handler: async (ctx, args) => {
    const c = await ctx.runQuery(internal.groups.groupInviteContext, args);
    if (!c) return;
    const link = `${siteUrl()}/join/${c.code}?email=${encodeURIComponent(c.toEmail)}`;
    await sendEmail(ctx, {
      kind: "essential",
      to: c.toEmail,
      subject: `${c.byName} added you to “${c.groupName}” on UnSplit`,
      text: `${c.byName} added you to the group “${c.groupName}” on UnSplit, a free app for splitting shared costs. Sign up with this email to see it: ${link}`,
      html: layout(
        `You’re in “${c.groupName}”`,
        `<p>${escapeHtml(c.byName)} added you to the group <strong>${escapeHtml(c.groupName)}</strong> on UnSplit, a free app for splitting shared costs.</p><p>Sign up with <strong>${escapeHtml(c.toEmail)}</strong> to see the expenses and balances.</p>`,
        link,
        "Open the group",
      ),
    });
  },
});
