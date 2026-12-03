import { useAuthActions } from "@convex-dev/auth/react";
import { DEFAULT_STYLE } from "@convex/lib/users";
import { Archive, BarChart3, ChevronsUpDown, LogOut, Repeat, Settings, Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { UserAvatar } from "@/components/common/Avatars";
import { useConfirm } from "@/components/common/ConfirmDialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useOffline } from "@/offline/context";
import { errorMessage } from "@/lib/format";
import { useMe } from "@/lib/hooks";
import { applyTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** Signs out and returns to the landing page. Always asked about first, as UnMoney and UnFuel ask: plainly when nothing is lost, as a warning when offline changes would be. */
export function useLogOut() {
  const { signOut } = useAuthActions();
  const { store } = useOffline();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const email = useMe()?.email;
  return async () => {
    // Counted from the database, so changes queued in another tab of this browser are not thrown away unasked.
    const pending = await store.pendingOnDisk();
    const ok = await confirm(
      pending > 0
        ? { title: "Sign out anyway?", description: `${pending} change${pending === 1 ? "" : "s"} haven’t synced yet and would be lost.`, action: "Sign out" }
        : { title: "Sign out?", description: `Your expenses stay safe on the server. This device forgets them until you sign in${email ? ` as ${email}` : ""} again.`, action: "Sign out", destructive: false },
    );
    if (!ok) return;
    try {
      await signOut();
    } catch (e) {
      toast.error(errorMessage(e));
      return;
    }
    applyTheme(DEFAULT_STYLE);
    navigate("/");
  };
}

/** Account switcher at the foot of the sidebar: name, email and the account-level pages. */
export function UserMenu({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const me = useMe();
  const logOut = useLogOut();
  const navigate = useNavigate();
  const go = (to: string) => {
    onNavigate?.();
    navigate(to);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "pressable hover:bg-surface-2 focus-visible:ring-ring flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left outline-none focus-visible:ring-[3px]",
            className,
          )}
        >
          {me ? <UserAvatar user={me} size="sm" /> : <span className="bg-surface-2 size-8 shrink-0 rounded-full" />}
          <span className="min-w-0 flex-1">
            <span className="text-text block truncate text-sm leading-tight font-medium">{me?.name ?? "…"}</span>
            <span className="text-text-faint block truncate text-xs">{me?.email}</span>
          </span>
          <ChevronsUpDown className="text-text-faint size-4 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" sideOffset={8} className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="text-text truncate font-medium">{me?.name}</div>
          <div className="text-text-muted truncate text-xs">{me?.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => go("/account")}>
          <Settings /> Account settings
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => go("/charts")}>
          <BarChart3 /> Spending charts
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => go("/expenses/recurring")}>
          <Repeat /> Recurring expenses
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => go("/trash")}>
          <Trash2 /> Deleted items
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => go("/archived")}>
          <Archive /> Archived
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void logOut()}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
