import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { CloudOff, Paperclip, Repeat } from "lucide-react";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { errorMessage, monthKey, monthLabel, monthShort } from "@/lib/format";
import { ALSO_IN_UNMONEY, deleteInUnMoney, sentToUnMoney } from "@/lib/handoff";
import { isTempId, useMutation } from "@/lib/convex";
import { useMe, usePopCount } from "@/lib/hooks";
import { focusOnce } from "@/lib/return-focus";
import { play } from "@/lib/sound";
import { useSettleIn } from "@/lib/useSettleIn";
import { cn } from "@/lib/utils";
import { useConfirm } from "./ConfirmDialog";
import { BusyLabel, CategoryIcon, RowSkeleton } from "./Misc";
import { Money } from "./Money";
import { SwipeToDelete, useSwipedRow, type SwipeRowState } from "./SwipeToDelete";

export type ExpenseListItem = {
  _id: Id<"expenses">;
  description: string;
  amountMinor: number;
  currency: string;
  date: number;
  category: string;
  isPayment: boolean;
  repeat: string;
  groupId: Id<"groups"> | null;
  groupName: string | null;
  payers: { userId: Id<"users">; name: string; paidMinor: number }[];
  payees: { userId: Id<"users">; name: string; owedMinor: number }[];
  mine: { paidMinor: number; owedMinor: number } | null;
  hasReceipt: boolean;
  deletedAt: number | null;
};

/**
 * Asks, soft-deletes, and offers Undo: the same flow the detail page uses. Resolves once the
 * question is answered, whichever way, so a swiped-open row can close.
 */
export function useDeleteExpense() {
  const confirm = useConfirm();
  const remove = useMutation(api.expenses.remove);
  const restore = useMutation(api.expenses.restore);
  return async (item: Pick<ExpenseListItem, "_id" | "isPayment">) => {
    const what = item.isPayment ? "payment" : "expense";
    const inUnMoney = sentToUnMoney(item._id);
    if (!(await confirm({ title: `Delete this ${what}?`, description: `Balances update right away. Anyone involved can restore it later from Deleted items.${inUnMoney ? ` ${ALSO_IN_UNMONEY}` : ""}`, action: "Delete" }))) return;
    play("thunk");
    try {
      await remove({ id: item._id });
      if (inUnMoney) {
        toast.success("Deleted. Opening UnMoney…");
        deleteInUnMoney(item._id);
        return;
      }
      toast.success("Deleted", { duration: 6000, action: { label: "Undo", onClick: () => restore({ id: item._id }).catch((err) => toast.error(errorMessage(err))) } });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
}

export function ExpenseRow({
  item,
  meId,
  showGroup,
  trailing,
  swipe,
  onDelete,
  animate,
}: {
  item: ExpenseListItem;
  /** The viewer, from the list (one subscription), not looked up per row. */
  meId: string | undefined;
  showGroup?: boolean;
  trailing?: ReactNode;
  /** With `onDelete`, the row slides left to uncover Delete. Rows not yet synced or already deleted stay put. */
  swipe?: SwipeRowState;
  onDelete?: () => void;
  /** Inside an AnimatePresence list: arrive with a short slide, leave by collapsing. */
  animate?: boolean;
}) {
  const reduce = useReducedMotion();
  const net = item.mine ? item.mine.paidMinor - item.mine.owedMinor : null;
  const payerText = item.payers.length === 0 ? "" : item.payers.length === 1 ? (item.payers[0].userId === meId ? "You" : item.payers[0].name) : `${item.payers.length} people`;
  const paymentText = item.isPayment
    ? `${item.payers[0]?.userId === meId ? "You" : item.payers[0]?.name} paid ${item.payees[0]?.userId === meId ? "you" : item.payees[0]?.name}`
    : null;
  const mon = monthShort(item.date);

  const link = (
    <Link
      to={`/expenses/${item._id}`}
      className="hover:bg-surface-2 active:bg-surface-2 focus-visible:ring-ring flex items-center gap-3 rounded-[10px] px-3 py-2.5 outline-none transition-colors duration-100 focus-visible:ring-[3px] focus-visible:ring-inset"
    >
      <div className="w-9 shrink-0 text-center leading-none">
        <div className="text-text-faint text-[10px] font-semibold tracking-[0.06em] uppercase">{mon}</div>
        <div className="text-text tnum mt-0.5 text-headline font-semibold tracking-[-0.02em]">{new Date(item.date).getDate()}</div>
      </div>
      <CategoryIcon slug={item.isPayment ? "payment" : item.category} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {/* A deleted row is struck through, not dimmed: at 60% opacity its small text falls to 2.4:1. */}
          <span className={cn("truncate text-sm font-medium", item.deletedAt && "line-through")}>{paymentText ?? item.description}</span>
          {item.repeat !== "never" ? <Repeat className="text-text-faint size-3.5 shrink-0" role="img" aria-label="Recurring" /> : null}
          {item.hasReceipt ? <Paperclip className="text-text-faint size-3.5 shrink-0" role="img" aria-label="Has receipt" /> : null}
          {isTempId(item._id) ? <CloudOff className="text-text-faint size-3.5 shrink-0" role="img" aria-label="Not synced yet" /> : null}
        </div>
        {/* The group gives way first, then the payer (down to "Y…"), the amount last. Not shrink-0 on the amount: that ran a 7-figure one under the figure on the right at 320px. */}
        <div className="text-text-faint flex gap-1 text-detail whitespace-nowrap">
          {item.isPayment ? null : <span className="min-w-[2ch] shrink-[100] truncate">{payerText}</span>}
          <span className="min-w-0 truncate">
            {item.isPayment ? null : "paid "}
            <Money minor={item.amountMinor} currency={item.currency} />
          </span>
          {showGroup && item.groupName ? <span className="min-w-0 shrink-[10000] truncate">· {item.groupName}</span> : null}
        </div>
      </div>
      <div className="shrink-0 text-right leading-tight">
        {net === null ? (
          <span className="text-text-faint text-xs">not involved</span>
        ) : net === 0 ? (
          <span className="text-text-faint text-xs">{item.isPayment ? "" : "no balance"}</span>
        ) : (
          <>
            <div className={cn("text-label font-medium", net > 0 ? "text-owed" : "text-owe")}>{item.isPayment ? (net > 0 ? "you paid" : "you received") : net > 0 ? "you lent" : "you borrowed"}</div>
            <Money minor={net} currency={item.currency} abs tone={net > 0 ? "positive" : "negative"} className="text-[14.5px] font-semibold tracking-[-0.01em]" />
          </>
        )}
      </div>
    </Link>
  );

  // Anything interactive beside the row (Stop repeating, Restore) sits next to the link, never inside it.
  const row = trailing ? (
    <div className="flex items-center pr-3">
      <div className="min-w-0 flex-1">{link}</div>
      {trailing}
    </div>
  ) : (
    link
  );

  const body = swipe && onDelete ? (
    <SwipeToDelete {...swipe} onDelete={onDelete} disabled={isTempId(item._id) || !!item.deletedAt}>
      {row}
    </SwipeToDelete>
  ) : (
    row
  );

  // Focus parks on the row when a page lands (LoadMore): lifted, so the neighbouring rows' swipe surfaces do not paint over its ring.
  const lifted = "focus-visible:relative focus-visible:z-10";
  if (!animate || reduce) return <li className={lifted}>{body}</li>;
  // The row grows and collapses in normal flow, so its neighbours move with it; no `layout` prop,
  // which would re-measure every row in the list on each change.
  return (
    <m.li
      className={lifted}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      // Leaving (a delete the person asked for) is quicker than arriving.
      exit={{ opacity: 0, height: 0, transition: { duration: 0.18, ease: [0.23, 1, 0.32, 1] } }}
      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      style={{ overflow: "hidden" }}
    >
      {body}
    </m.li>
  );
}

export function ExpenseList({
  items,
  hasMore,
  onLoadMore,
  loadingMore,
  showGroup,
  empty,
}: {
  items: ExpenseListItem[] | undefined;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  showGroup?: boolean;
  empty: ReactNode;
}) {
  const me = useMe();
  const swipe = useSwipedRow();
  const del = useDeleteExpense();
  // The rows on screen when the list first shows rise in; later arrivals use the row's own slide.
  const listRef = useRef<HTMLDivElement>(null);
  useSettleIn(listRef, ":scope > section > ul > li", items !== undefined && items.length > 0);
  // Back or Forward between two visits of one list keeps this instance, and that visit's rows would grow in from no height in the commit where the scroll is restored: a new list has them there from the start.
  const pops = usePopCount();
  if (items === undefined) return <RowSkeleton count={6} />;
  if (items.length === 0) return <>{empty}</>;
  const groups: { key: string; items: ExpenseListItem[] }[] = [];
  for (const it of items) {
    const k = monthKey(it.date);
    const last = groups[groups.length - 1];
    if (last && last.key === k) last.items.push(it);
    else groups.push({ key: k, items: [it] });
  }
  return (
    <div key={pops} ref={listRef} className="card px-1 pb-1">
      {groups.map((g) => (
        <section key={g.key}>
          <h2 className="text-text-faint px-3 pt-3.5 pb-1.5 text-label font-semibold tracking-[0.06em] uppercase">{monthLabel(g.key)}</h2>
          <ul>
            {/* initial={false}: rows already there when the page opens don't slide in, only ones that arrive later */}
            <AnimatePresence initial={false}>
              {g.items.map((it) => (
                <ExpenseRow key={it._id} item={it} meId={me?._id} showGroup={showGroup} swipe={swipe.row(it._id)} onDelete={() => del(it).finally(swipe.close)} animate />
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
      {/* Kept while a page is on its way (hasMore is unknown then), so "Loading…" shows and the button does not drop out. Not keyed by the row count: a row added or deleted elsewhere would remount the button, and a dialog opened from it could not give focus back. */}
      {hasMore || loadingMore ? <LoadMore onLoadMore={onLoadMore} loading={loadingMore} /> : null}
    </div>
  );
}

/** Fetches the next page as it scrolls into view; the button stays for keyboards and screen readers. */
export function LoadMore({ onLoadMore, loading }: { onLoadMore?: () => void; loading?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const load = useEffectEvent(() => onLoadMore?.());
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // The newest entry: two can come in one call (the sentinel as it was when first observed, then after the page's scroll position is restored), and the older one would leave the button in view and idle.
    const io = new IntersectionObserver((entries) => setVisible(entries[entries.length - 1].isIntersecting), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Re-checked after every render, not only when `loading` ends: on a tall screen the sentinel may still be in view, and a page already in the session cache (the list reopened after Back) lands without `loading` ever turning true.
  // shortcut: such pages follow one another until the observer reports the sentinel gone, so a long cached history comes back several pages at a time; look again on the next frame instead if that ever stutters.
  useEffect(() => {
    if (visible && !loading) load();
  });
  // The button goes away with the last page. Focus it holds moves to the last row, not to the top of the page: to the row, not its link, so an Enter meant for the button opens nothing. A layout effect: its cleanup runs while the button is still in the document.
  useLayoutEffect(() => {
    const el = ref.current;
    return () => {
      if (!el?.contains(document.activeElement)) return;
      const rows = el.parentElement?.querySelectorAll("li");
      if (rows?.length) focusOnce(rows[rows.length - 1]);
    };
  }, []);
  // A page that lands with more to come leaves the button where it is. Focus it holds moves to the row that was last before, so Tab goes on into the new rows; a page that brings no rows leaves focus on the button.
  // After every render, not when `loading` ends: a page already in the session cache (the list reopened after Back) lands without it ever turning true.
  // shortcut: a row that turns up at the end for another reason (an expense re-dated on another device) moves focus the same way; tell a page that was asked for from one that was not if that ever matters.
  const from = useRef<HTMLElement>(undefined);
  useLayoutEffect(() => {
    const el = ref.current;
    const rows = el?.parentElement?.querySelectorAll("li");
    const last = rows?.[rows.length - 1];
    if (from.current?.isConnected && last !== from.current && el?.contains(document.activeElement)) focusOnce(from.current);
    from.current = last;
  });
  return (
    <div ref={ref} className="flex justify-center py-3">
      {/* aria-disabled, not disabled: Chromium takes focus off a button once it is disabled, and the hand-off above would find it on <body>. */}
      <Button variant="outline" size="sm" onClick={loading ? undefined : onLoadMore} aria-disabled={loading || undefined} className="aria-disabled:pointer-events-none aria-disabled:opacity-50">
        <BusyLabel busy={Boolean(loading)} idle="Show more" pending="Loading…" />
      </Button>
    </div>
  );
}
