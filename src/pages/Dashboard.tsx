import { ArrowRight, ChevronRight, HandCoins, Plus, UserPlus, Users } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { GroupAvatar, UserAvatar } from "@/components/common/Avatars";
import { ExpenseRow, useDeleteExpense } from "@/components/common/ExpenseList";
import { useSwipedRow } from "@/components/common/SwipeToDelete";
import { EmptyState, ListRowSkeleton, PageHeader, RowSkeleton, Section } from "@/components/common/Misc";
import { BalanceChip, Money } from "@/components/common/Money";
import { SettledBell } from "@/components/common/SettledBell";
import { useDialogs } from "@/components/dialogs/DialogProvider";
import { Button } from "@/components/ui/button";
import { firstName, formatDate } from "@/lib/format";
import { useFormatMoney, useFriends, useGroups, useMe } from "@/lib/hooks";
import { useDesktop } from "@/lib/media";
import { usePagedExpenses } from "@/lib/usePagedExpenses";
import { useSettleIn } from "@/lib/useSettleIn";
import { cn } from "@/lib/utils";

function greeting(now: Date) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function Dashboard() {
  const me = useMe();
  const friends = useFriends();
  const groups = useGroups();
  // A few spare rows: a page can lose some to the list's filters (a deleted group's expenses).
  const recent = usePagedExpenses({}, 10);
  const dialogs = useDialogs();

  const totals: Record<string, { owe: number; owed: number }> = {};
  for (const f of friends ?? []) {
    for (const [cur, v] of Object.entries(f.balances)) {
      const t = (totals[cur] ??= { owe: 0, owed: 0 });
      if (v > 0) t.owed += v;
      else t.owe += -v;
    }
  }
  const currencies = Object.keys(totals);
  const nets = currencies.map((c) => ({ currency: c, net: totals[c].owed - totals[c].owe })).filter((x) => x.net !== 0);
  // Currencies that disagree in direction are shown signed; otherwise the label carries the direction.
  const mixed = nets.some((n) => n.net < 0) && nets.some((n) => n.net > 0);
  const owe = (friends ?? []).filter((f) => Object.values(f.balances).some((v) => v < 0));
  const owed = (friends ?? []).filter((f) => Object.values(f.balances).some((v) => v > 0));
  const settled = (friends ?? []).filter((f) => Object.values(f.balances).every((v) => v === 0));
  const nothingYet = friends?.length === 0 && groups?.length === 0;
  const [now] = useState(() => new Date());
  const desktop = useDesktop();
  const recentItems = recent.items?.slice(0, 5);
  const swipe = useSwipedRow();
  const del = useDeleteExpense();
  const fmt = useFormatMoney();
  const recentRef = useRef<HTMLUListElement>(null);
  useSettleIn(recentRef, ":scope > li", (recentItems?.length ?? 0) > 0);

  return (
    <div>
      <PageHeader
        title={me ? `${greeting(now)}, ${firstName(me.name)}` : "Dashboard"}
        tabTitle="Dashboard"
        subtitle={formatDate(now.getTime(), "weekday")}
      />

      {friends === undefined ? (
        <RowSkeleton />
      ) : nothingYet ? (
        <EmptyState
          icon={Users}
          title="Nothing to split yet"
          description="Start a group for a trip or a flat, or add a friend to share one-off costs with."
          action={
            <div className="flex gap-2">
              <Button onClick={() => dialogs.createGroup()}>
                <Users /> Start a group
              </Button>
              <Button variant="outline" onClick={() => dialogs.addFriend()}>
                <UserPlus /> Add a friend
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <section className="hero-gradient shadow-hero relative mb-4 overflow-hidden rounded-[18px] px-6 py-5 text-white">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_200px_at_85%_-20%,rgba(255,255,255,0.22),transparent_60%)]" />
            <div className="relative grid grid-cols-1 gap-5 sm:grid-cols-[1.4fr_1fr_1fr] sm:items-end lg:grid-cols-[1.4fr_1fr_1fr_auto]">
              <div className="@container">
                <div className="text-detail font-medium text-white">
                  {nets.length === 0 ? "Overall" : nets.every((n) => n.net < 0) ? "Overall, you owe" : nets.every((n) => n.net > 0) ? "Overall, you’re owed" : "Overall"}
                </div>
                {nets.length === 0 ? (
                  <div className="mt-1 flex items-center gap-2.5 text-[32px] leading-none font-semibold tracking-[-0.03em]">
                    All settled up <SettledBell className="text-[26px] text-white/90" />
                  </div>
                ) : (
                  <div className="mt-1 flex flex-col gap-0.5">
                    {nets.map((n) => (
                      <span key={n.currency} style={fit(fmt(mixed ? n.net : Math.abs(n.net), n.currency, { signDisplay: mixed ? "always" : "never" }), nets.length === 1 ? 40 : 26)}>
                        <Money minor={n.net} currency={n.currency} abs={!mixed} signDisplay={mixed ? "always" : "never"} className="block leading-none font-semibold tracking-[-0.03em]" />
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {/* Phones: the two stats share one row under the headline instead of stacking into a screen-tall card; from sm they sit in the outer grid. */}
              <div className="grid grid-cols-2 gap-5 sm:contents">
                <HeroStat label="You owe" tone="owe">
                  {currencies.filter((c) => totals[c].owe > 0).length === 0 ? <span className="text-white/70">nothing</span> : currencies.filter((c) => totals[c].owe > 0).map((c) => <span key={c} className="block" style={fit(fmt(totals[c].owe, c), 20)}><Money minor={totals[c].owe} currency={c} /></span>)}
                </HeroStat>
                <HeroStat label="You’re owed" tone="owed">
                  {currencies.filter((c) => totals[c].owed > 0).length === 0 ? <span className="text-white/70">nothing</span> : currencies.filter((c) => totals[c].owed > 0).map((c) => <span key={c} className="block" style={fit(fmt(totals[c].owed, c), 20)}><Money minor={totals[c].owed} currency={c} /></span>)}
                </HeroStat>
              </div>
              <div className="flex flex-wrap gap-2 sm:col-span-3 lg:col-span-1 lg:self-center">
                {/* A dark tint, not a light one: white on a lightened hero is 3.1 to 4.2:1 across the accents, on this it is 4.95:1 or more. */}
                <Button onClick={() => dialogs.settleUp()} className="bg-black/15 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)] backdrop-blur-sm hover:bg-black/25">
                  <HandCoins /> Settle up
                </Button>
                <Button onClick={() => dialogs.addExpense()} className="bg-white text-brand-ink shadow-[0_1px_2px_rgba(0,0,0,0.15)] hover:bg-white/90 dark:text-[#14543b]">
                  <Plus /> Add expense
                </Button>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Section title="You owe" actions={<span className="text-text-faint text-xs">{owe.length === 0 ? "" : `${owe.length} ${owe.length === 1 ? "person" : "people"}`}</span>}>
              {owe.length === 0 ? <p className="text-text-faint px-4 py-7 text-center text-sm">You don’t owe anyone.</p> : (
                <ul className="p-1">
                  {owe.map((f) => (
                    <FriendLine key={f.user._id} user={f.user} balances={Object.fromEntries(Object.entries(f.balances).filter(([, v]) => v < 0))} action="Settle up" onAction={() => dialogs.settleUp({ friendId: f.user._id, payerId: me?._id, payeeId: f.user._id })} />
                  ))}
                </ul>
              )}
            </Section>
            <Section title="You’re owed" actions={<span className="text-text-faint text-xs">{owed.length === 0 ? "" : `${owed.length} ${owed.length === 1 ? "person" : "people"}`}</span>}>
              {owed.length === 0 ? <p className="text-text-faint px-4 py-7 text-center text-sm">Nobody owes you.</p> : (
                <ul className="p-1">
                  {owed.map((f) => (
                    <FriendLine key={f.user._id} user={f.user} balances={Object.fromEntries(Object.entries(f.balances).filter(([, v]) => v > 0))} action="Settle up" onAction={() => dialogs.settleUp({ friendId: f.user._id, payerId: f.user._id, payeeId: me?._id })} />
                  ))}
                </ul>
              )}
            </Section>
          </div>

          {/* Phones and tablets have no sidebar: the groups and friends live here, on the Home tab. */}
          {desktop ? null : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Section title="Groups" actions={<AddButton label="Create a group" onClick={() => dialogs.createGroup()} />}>
              {groups === undefined ? (
                <ListRowSkeleton />
              ) : groups.length === 0 ? (
                <p className="text-text-faint px-4 py-7 text-center text-sm">No groups yet.</p>
              ) : (
                <ul className="p-1">
                  {groups.map((g) => (
                    <ListRow key={g._id} to={`/groups/${g._id}`} name={g.name} avatar={<GroupAvatar group={g} size="sm" />} balances={g.myBalance} />
                  ))}
                </ul>
              )}
            </Section>
            <Section title="Friends" actions={<AddButton label="Add a friend" onClick={() => dialogs.addFriend()} />}>
              {friends.length === 0 ? (
                <p className="text-text-faint px-4 py-7 text-center text-sm">No friends yet.</p>
              ) : (
                <ul className="p-1">
                  {friends.map((f) => (
                    <ListRow key={f.user._id} to={`/friends/${f.user._id}`} name={f.user.name} avatar={<UserAvatar user={f.user} size="sm" />} balances={f.balances} plain />
                  ))}
                </ul>
              )}
            </Section>
          </div>
          )}

          {recentItems && recentItems.length > 0 ? (
            <Section
              className="mt-4"
              title="Recent"
              actions={
                <Link to="/expenses" className="text-text-faint hover:text-text relative inline-flex items-center gap-1 text-xs font-medium after:absolute after:-inset-3.5 pointer-fine:after:hidden">
                  All expenses <ArrowRight className="size-3.5" />
                </Link>
              }
            >
              <ul ref={recentRef} className="p-1">
                {recentItems.map((it) => (
                  <ExpenseRow key={it._id} item={it} meId={me?._id} showGroup swipe={swipe.row(it._id)} onDelete={() => del(it).finally(swipe.close)} />
                ))}
              </ul>
            </Section>
          ) : null}

          {settled.length > 0 ? (
            <p className="text-text-faint mt-4 text-xs">
              Settled up with {settled.map((f) => f.user.name).slice(0, 6).join(", ")}
              {settled.length > 6 ? ` and ${settled.length - 6} more` : ""}.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

/** The "+" in a section's title row; a full touch target without making the row taller. */
function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon-sm" className="text-text-faint -my-2 -mr-2" aria-label={label} onClick={onClick}>
      <Plus />
    </Button>
  );
}

/** A group or friend row on the Home tab: avatar, name, the balance with them, and a chevron. */
function ListRow({ to, name, avatar, balances, plain }: { to: string; name: string; avatar: React.ReactNode; balances: Record<string, number>; plain?: boolean }) {
  return (
    <li>
      <Link to={to} className="hover:bg-surface-2 active:bg-surface-2 flex min-h-11 items-center gap-3 rounded-[10px] px-3 py-2 outline-none transition-colors duration-100 focus-visible:ring-[3px] focus-visible:ring-ring">
        {avatar}
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
        <BalanceChip balances={balances} plain={plain} />
        <ChevronRight className="text-text-faint size-4 shrink-0" />
      </Link>
    </li>
  );
}

/**
 * The hero's amounts: `max` px, and smaller only when the amount would not fit its @container on one line
 * (a digit is about 0.6em), so seven figures, or a currency with no decimals, shrink instead of being cut off.
 */
function fit(text: string, max: number): React.CSSProperties {
  return { fontSize: `min(${max}px, calc(100cqi / ${(text.length * 0.62).toFixed(2)}))` };
}

function HeroStat({ label, tone, children }: { label: string; tone: "owe" | "owed"; children: React.ReactNode }) {
  return (
    <div className="@container">
      <div className="text-detail font-medium text-white">{label}</div>
      <div className={cn("mt-0.5 text-xl font-semibold tracking-[-0.02em]", tone === "owe" ? "text-[#ffd9ce]" : "text-[#d9f7e6]")}>{children}</div>
    </div>
  );
}

function FriendLine({ user, balances, action, onAction }: { user: { _id: string; name: string; image?: string }; balances: Record<string, number>; action: string; onAction: () => void }) {
  return (
    <li className="group hover:bg-surface-2 active:bg-surface-2 flex items-center gap-3 rounded-[10px] px-3 py-2 transition-colors duration-100">
      <Link to={`/friends/${user._id}`} className="flex min-w-0 flex-1 items-center gap-3 outline-none focus-visible:underline">
        <UserAvatar user={user} size="sm" />
        <span className="truncate text-sm font-medium">{user.name}</span>
      </Link>
      <div className="flex flex-col items-end">
        {Object.entries(balances).map(([c, v]) => (
          <Money key={c} minor={v} currency={c} abs tone={v > 0 ? "positive" : "negative"} className="text-sm font-semibold tracking-[-0.01em]" />
        ))}
      </div>
      {/* Hidden until hover only where there is a hover; on touch screens it is always there to tap. */}
      <Button variant="outline" size="xs" className="pointer-fine:opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100" onClick={onAction}>
        {action}
      </Button>
    </li>
  );
}
