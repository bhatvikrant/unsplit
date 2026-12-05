import { useQuery } from "@/lib/convex";
import { Activity, LayoutDashboard, Plus, ReceiptText } from "lucide-react";
import { Link, NavLink } from "react-router";
import { api } from "@convex/_generated/api";
import { GroupAvatar, UserAvatar } from "@/components/common/Avatars";
import { BalanceChip } from "@/components/common/Money";
import { useDialogs } from "@/components/dialogs/DialogProvider";
import { Skeleton } from "@/components/ui/skeleton";
import { useFriends, useGroups } from "@/lib/hooks";
import { useDesktop } from "@/lib/media";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { UserMenu } from "./UserMenu";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "pressable flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset coarse:min-h-11",
    isActive ? "bg-surface text-text shadow-card [&>svg]:text-brand" : "text-text-muted hover:bg-surface-2 hover:text-text active:bg-surface-2",
  );

const rowClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "pressable flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset coarse:min-h-11",
    isActive ? "bg-surface text-text shadow-card" : "text-text hover:bg-surface-2 active:bg-surface-2",
  );

/** Placeholder rows while the groups or friends load, the height of the rows that replace them. */
function NavSkeleton() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-2.5 px-2.5 py-1.5 coarse:min-h-11" aria-hidden>
          <Skeleton className="size-6 rounded-[7px]" />
          <Skeleton className="h-3 w-24" />
        </div>
      ))}
    </>
  );
}

function SectionHeading({ label, action, onAction }: { label: string; action: string; onAction: () => void }) {
  return (
    <div className="mb-1 flex items-center justify-between pr-1 pl-2.5">
      <span className="text-text-faint text-caption font-semibold tracking-[0.06em] uppercase">{label}</span>
      <button
        type="button"
        aria-label={action}
        onClick={onAction}
        className="pressable text-text-faint hover:bg-surface-2 hover:text-text flex size-6 items-center coarse:size-10 coarse:-my-2 justify-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const groups = useGroups();
  const friends = useFriends();
  const unread = useQuery(api.activity.unreadCount);
  const dialogs = useDialogs();
  // In the phone menu these open a dialog, so the menu closes first, as it does for a link.
  const start = (open: () => void) => () => {
    onNavigate?.();
    open();
  };

  return (
    <nav className="flex flex-col gap-5 text-sm" aria-label="Main">
      <div className="flex flex-col gap-0.5">
        <NavLink to="/dashboard" className={linkClass} onClick={onNavigate}>
          <LayoutDashboard className="size-4" /> Dashboard
        </NavLink>
        <NavLink to="/activity" className={linkClass} onClick={onNavigate}>
          <Activity className="size-4" /> Recent activity
          {unread ? <span className="bg-brand text-on-brand ml-auto rounded-full px-1.5 text-caption leading-4 font-semibold">{unread}</span> : null}
        </NavLink>
        <NavLink to="/expenses" className={linkClass} end onClick={onNavigate}>
          <ReceiptText className="size-4" /> All expenses
        </NavLink>
      </div>

      <div>
        <SectionHeading label="Groups" action="Create a group" onAction={start(dialogs.createGroup)} />
        <div className="flex flex-col gap-0.5">
          {groups === undefined ? (
            <NavSkeleton />
          ) : groups.length === 0 ? (
            <button type="button" className="text-text-faint hover:text-text px-2.5 py-1 text-left text-xs coarse:min-h-11 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset" onClick={start(dialogs.createGroup)}>
              No groups yet. Create one.
            </button>
          ) : (
            groups.map((g) => (
              <NavLink key={g._id} to={`/groups/${g._id}`} className={rowClass} onClick={onNavigate}>
                <GroupAvatar group={g} size="xs" />
                <span className="truncate">{g.name}</span>
                <BalanceChip balances={g.myBalance} className="ml-auto" />
              </NavLink>
            ))
          )}
        </div>
      </div>

      <div>
        <SectionHeading label="Friends" action="Add a friend" onAction={start(dialogs.addFriend)} />
        <div className="flex flex-col gap-0.5">
          {friends === undefined ? (
            <NavSkeleton />
          ) : friends.length === 0 ? (
            <button type="button" className="text-text-faint hover:text-text px-2.5 py-1 text-left text-xs coarse:min-h-11 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset" onClick={start(dialogs.addFriend)}>
              No friends yet. Add one.
            </button>
          ) : (
            friends.map((f) => (
              <NavLink key={f.user._id} to={`/friends/${f.user._id}`} className={rowClass} onClick={onNavigate}>
                <UserAvatar user={f.user} size="xs" />
                <span className="truncate">{f.user.name}</span>
                <BalanceChip balances={f.balances} plain className="ml-auto" />
              </NavLink>
            ))
          )}
        </div>
      </div>
    </nav>
  );
}

export function Sidebar() {
  // Below `lg` the sidebar is not shown; not mounting it saves its three subscriptions and the avatars on phones.
  const desktop = useDesktop();
  if (!desktop) return null;
  // its own paper, so a page pattern stops at the sidebar (as in UnMoney and UnFuel)
  return (
    <aside className="bg-background sticky top-0 flex h-dvh w-[248px] shrink-0 flex-col gap-4 overflow-y-auto overscroll-contain border-r px-3 pt-3 pb-3">
      <Link to="/dashboard" className="mb-1 inline-flex w-fit rounded-lg px-2 py-1.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring" aria-label="UnSplit home">
        <Logo />
      </Link>
      <SidebarContent />
      <div className="mt-auto pt-4">
        <UserMenu />
      </div>
    </aside>
  );
}
