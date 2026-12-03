import { ConvexError, v } from "convex/values";
import { action, internalAction, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { assertFriends, ensureFriendship, friendshipOf, friendshipsOf, otherOf, pairKeyOf, requireUser, requireUserId } from "./lib/access";
import { computeUserBalances, mapToRecord } from "./lib/balances";
import { escapeHtml, layout, sendEmail, siteUrl, type SendResult } from "./lib/email";
import { enforceLimit } from "./lib/rateLimit";
import { formatMoney } from "./lib/money";
import { findOrCreateUser, isValidEmail, normalizeEmail, publicUser, publicUsers } from "./lib/users";
import { logActivity } from "./lib/activity";
import { idempotent } from "./lib/idempotency";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await requireUserId(ctx);
    // The friendships are read once; before, each friend cost another lookup for its lastActivityAt.
    const friendships = await friendshipsOf(ctx, me);
    const byFriend = new Map(friendships.map((f) => [otherOf(f, me), f]));
    const [balances, users] = await Promise.all([computeUserBalances(ctx, me), publicUsers(ctx, [...byFriend.keys()], me)]);
    return users
      .map((u) => {
        const rec = mapToRecord(balances.byFriend.get(u._id));
        // An archived friend is back in the lists for as long as there is a balance with them.
        const archived = Boolean(byFriend.get(u._id)?.archivedBy?.includes(me)) && Object.values(rec).every((v) => v === 0);
        return { user: u, balances: rec, archived, lastActivityAt: byFriend.get(u._id)?.lastActivityAt ?? 0 };
      })
      .sort((a, b) => a.user.name.localeCompare(b.user.name));
  },
});

export const get = query({
  args: { friendId: v.id("users") },
  handler: async (ctx, { friendId }) => {
    const me = await requireUserId(ctx);
    const friendship = await assertFriends(ctx, me, friendId);
    const [user, balances] = await Promise.all([ctx.db.get(friendId).then((u) => publicUser(ctx, u, me)), computeUserBalances(ctx, me)]);
    if (!user) throw new ConvexError("Friend not found");
    const perGroup = balances.byFriendGroup.get(friendId) ?? new Map();
    const breakdown: { groupId: Id<"groups"> | null; groupName: string; balances: Record<string, number> }[] = [];
    for (const [key, m] of perGroup) {
      const rec = mapToRecord(m);
      if (Object.keys(rec).length === 0) continue;
      if (key === "none") breakdown.push({ groupId: null, groupName: "Non-group expenses", balances: rec });
      else {
        const g = await ctx.db.get(key as Id<"groups">);
        breakdown.push({ groupId: key as Id<"groups">, groupName: g?.name ?? "Group", balances: rec });
      }
    }
    return {
      user,
      total: mapToRecord(balances.byFriend.get(friendId)),
      breakdown,
      pairKey: friendship.pairKey,
      since: friendship._creationTime,
      archived: Boolean(friendship.archivedBy?.includes(me)),
    };
  },
});

export const add = mutation({
  args: { name: v.optional(v.string()), email: v.optional(v.string()), clientKey: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    return await idempotent(ctx, me._id, args.clientKey, async () => {
    const email = normalizeEmail(args.email);
    const name = args.name?.trim();
    if (email && !isValidEmail(email)) throw new ConvexError("That email doesn’t look right");
    if (!name && !email) throw new ConvexError("Enter a name or an email");
    if (email && email === me.email) throw new ConvexError("That’s your own email");
    const friendId = await findOrCreateUser(ctx, { name, email, invitedBy: me._id });
    if (friendId === me._id) throw new ConvexError("You can’t add yourself");
    const existed = await friendshipOf(ctx, me._id, friendId);
    if (existed) return { friendId, alreadyFriends: true };
    await ensureFriendship(ctx, me._id, friendId, me._id);
    await logActivity(ctx, { type: "friend_added", actorId: me._id, subjectUserId: friendId, recipients: [me._id, friendId] });
    const friend = await ctx.db.get(friendId);
    if (friend?.isPlaceholder && friend.email) {
      await enforceLimit(ctx, "inviteEmail", me._id, "Invite");
      await ctx.scheduler.runAfter(0, internal.friends.sendInviteEmail, { toUserId: friendId, byUserId: me._id });
    }
    return { friendId, alreadyFriends: false };
    });
  },
});

export const remove = mutation({
  args: { friendId: v.id("users") },
  handler: async (ctx, { friendId }) => {
    const me = await requireUserId(ctx);
    const f = await friendshipOf(ctx, me, friendId);
    if (!f) return; // already gone: a replayed sync
    const balances = await computeUserBalances(ctx, me);
    const rec = mapToRecord(balances.byFriend.get(friendId));
    if (Object.keys(rec).length > 0) throw new ConvexError("Settle up before removing this friend");
    await ctx.db.delete(f._id);
  },
});

/** Archive or unarchive a friend for the caller alone; the friend's own lists are untouched. */
export const setArchived = mutation({
  args: { friendId: v.id("users"), archived: v.boolean() },
  handler: async (ctx, { friendId, archived }) => {
    const me = await requireUserId(ctx);
    const f = await assertFriends(ctx, me, friendId);
    if (Boolean(f.archivedBy?.includes(me)) === archived) return; // already so: a replayed call logs nothing twice
    const others = (f.archivedBy ?? []).filter((id) => id !== me);
    await ctx.db.patch(f._id, { archivedBy: archived ? [...others, me] : others });
    // To the caller only: the friend is not told.
    await logActivity(ctx, { type: archived ? "friend_archived" : "friend_unarchived", actorId: me, subjectUserId: friendId, notify: false });
  },
});

export const inviteContext = internalQuery({
  args: { toUserId: v.id("users"), byUserId: v.id("users") },
  handler: async (ctx, { toUserId, byUserId }) => {
    const to = await ctx.db.get(toUserId);
    const by = await ctx.db.get(byUserId);
    if (!to?.email || !by) return null;
    return { toEmail: to.email, toName: to.name ?? "there", byName: by.name ?? "A friend" };
  },
});

export const sendInviteEmail = internalAction({
  args: { toUserId: v.id("users"), byUserId: v.id("users") },
  handler: async (ctx, args) => {
    const c = await ctx.runQuery(internal.friends.inviteContext, args);
    if (!c) return;
    const link = `${siteUrl()}/login`;
    await sendEmail(ctx, {
      kind: "essential",
      to: c.toEmail,
      subject: `${c.byName} wants to share expenses with you on UnSplit`,
      text: `${c.byName} added you on UnSplit, a free app for splitting shared costs. Sign in with Google using this email address to see what you share: ${link}`,
      html: layout(
        `${c.byName} added you on UnSplit`,
        `<p>${escapeHtml(c.byName)} added you as a friend on UnSplit, a free app for splitting shared costs.</p><p>Sign in with Google using <strong>${escapeHtml(c.toEmail)}</strong> and everything they’ve shared with you will already be there.</p>`,
        link,
        "Join UnSplit",
      ),
    });
  },
});

export const reminderContext = internalQuery({
  args: { friendId: v.id("users") },
  handler: async (ctx, { friendId }) => {
    const me = await requireUser(ctx);
    await assertFriends(ctx, me._id, friendId);
    const friend = await ctx.db.get(friendId);
    if (!friend) throw new ConvexError("Friend not found");
    const balances = await computeUserBalances(ctx, me._id);
    const rec = mapToRecord(balances.byFriend.get(friendId));
    return { meId: me._id, meName: me.name ?? "Your friend", friendEmail: friend.email, friendName: friend.name ?? "there", balances: rec };
  },
});

export const logReminder = internalMutation({
  args: { actorId: v.id("users"), friendId: v.id("users"), sent: v.boolean() },
  handler: async (ctx, { actorId, friendId, sent }) => {
    await logActivity(ctx, { type: "reminder_sent", actorId, subjectUserId: friendId, payload: { sent }, recipients: [actorId, friendId], notify: false });
  },
});

const REMIND_FAILURE: Record<Exclude<SendResult, "queued">, string> = {
  not_configured: "Email isn’t set up on this deployment yet",
  suppressed: "Emails to this address bounce, so UnSplit stopped sending to it",
  over_budget: "UnSplit has sent all the email it can today. Try again tomorrow.",
};

/** Email a friend what they owe you. */
export const remind = action({
  args: { friendId: v.id("users") },
  handler: async (ctx, { friendId }): Promise<{ sent: boolean; reason?: string }> => {
    const c = await ctx.runQuery(internal.friends.reminderContext, { friendId });
    const owed = Object.entries(c.balances).filter(([, v]) => v > 0);
    if (owed.length === 0) return { sent: false, reason: "They don’t owe you anything right now" };
    if (!c.friendEmail) return { sent: false, reason: "This friend has no email address" };
    if (!process.env.RESEND_API_KEY) return { sent: false, reason: "Email isn’t set up on this deployment yet" };
    await enforceLimit(ctx, "reminderEmail", c.meId, "Reminder");
    await enforceLimit(ctx, "reminderToFriend", `${c.meId}:${friendId}`, "Reminder");
    const amounts = owed.map(([cur, v]) => formatMoney(v, cur)).join(" and ");
    const link = `${siteUrl()}/friends/${c.meId}`;
    const result = await sendEmail(ctx, {
      kind: "essential",
      to: c.friendEmail,
      subject: `Reminder: you owe ${c.meName} ${amounts}`,
      text: `Hi ${c.friendName}, a friendly reminder that you owe ${c.meName} ${amounts} on UnSplit. ${link}`,
      html: layout(`A friendly reminder from ${c.meName}`, `<p>You currently owe ${escapeHtml(c.meName)} <strong>${escapeHtml(amounts)}</strong>.</p><p>Open UnSplit to see the details and settle up.</p>`, link, "View balance"),
    });
    const ok = result === "queued";
    await ctx.runMutation(internal.friends.logReminder, { actorId: c.meId, friendId, sent: ok });
    return { sent: ok, reason: ok ? undefined : REMIND_FAILURE[result] };
  },
});

export const pairKey = query({
  args: { friendId: v.id("users") },
  handler: async (ctx, { friendId }) => {
    const me = await requireUserId(ctx);
    return pairKeyOf(me, friendId);
  },
});
