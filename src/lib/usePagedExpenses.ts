import { useOfflineStatus, useQueries } from "@/lib/convex";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { ExpenseListItem } from "@/components/common/ExpenseList";
import { useLastDefined, useMe, usePopCount } from "@/lib/hooks";
import { useOffline } from "@/offline/context";

type Args = { groupId?: Id<"groups">; friendId?: Id<"users">; search?: string; includeDeleted?: boolean };

// The pages each history entry had, so Back from an expense lands where the list was left (see ScrollRestoration in App.tsx).
// shortcut: kept in memory, so a reload starts from the first page again, as on Trash; keep it in sessionStorage if that matters.
const kept = new Map<string, string[]>();

/**
 * Convex pagination over `expenses.list`: every loaded page is a live subscription through the
 * offline layer, so queued changes show on any page and new expenses land in the first, and the
 * server keeps pages adjacent as rows come and go. While the arguments change (a new search) the
 * previous list stays up instead of a skeleton.
 */
export function usePagedExpenses(args: Args, pageSize = 50) {
  const key = JSON.stringify(args);
  // Per account too: a cursor is only good for the query that made it, and `list` reads by the signed-in user.
  // And per emptying of the offline store (a sign-out): the pages kept before it are no longer on the device, and offline they could not arrive.
  const entry = `${useOffline().store.wipes} ${useMe()?._id} ${useLocation().key} ${key}`;
  // Cursors belong to one set of arguments; a new key starts from what this history entry had for it, or from the first page.
  // So does Back or Forward between two visits of one list, where nothing remounts: the pages are then the ones that entry kept (the rows too: ExpenseList).
  const pops = usePopCount();
  const [paging, setPaging] = useState(() => ({ key, pops, cursors: kept.get(entry) ?? [] }));
  if (paging.pops !== pops) setPaging({ key, pops, cursors: kept.get(entry) ?? [] });
  const cursors = paging.key === key ? paging.cursors : (kept.get(entry) ?? []);
  const { offline } = useOfflineStatus();
  // shortcut: a search reads 500 rows a page so a rare term doesn't take dozens of round trips; add a search index if lists grow past a few thousand rows.
  const numItems = args.search ? 500 : pageSize;
  // Every page but the last is pinned to the range it had when the next one was loaded
  // (`endCursor`, as Convex's own usePaginatedQuery does); otherwise a new expense pushing page
  // 1's last row past `numItems` would drop that row into no page at all until a reload.
  const pages = useQueries(
    api.expenses.list,
    [null, ...cursors].map((cursor, i) => ({ ...args, paginationOpts: { numItems, cursor, endCursor: cursors[i] } })),
  );
  const last = pages[pages.length - 1];
  const next = last && !last.isDone ? last.continueCursor : null;
  const hasMore = next !== null;
  const loadingMore = cursors.length > 0 && last === undefined;

  const items = useMemo(() => {
    // Asking for the next page re-reads the one before it (it gains an endCursor): until every page is in, the list stays as it was.
    if (pages.some((p) => !p)) return undefined;
    const seen = new Set<string>();
    const out: ExpenseListItem[] = [];
    for (const p of pages) {
      for (const it of p?.page ?? []) {
        if (seen.has(it._id)) continue;
        seen.add(it._id);
        out.push(it as ExpenseListItem);
      }
    }
    // Nothing kept yet with more to read is still loading, not empty.
    return out.length === 0 && hasMore ? undefined : out;
  }, [pages, hasMore]);
  // Kept once every page is in, not when one is asked for: only pages already in the offline store's memory render in the first commit, which is when the scroll is restored (and offline they are all there is).
  useEffect(() => {
    if (items && cursors.length) kept.set(entry, cursors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, items]);

  const loadMore = () => {
    // Not offline: a page that is not on this device cannot arrive, and the list would wait on it, frozen on its last snapshot.
    if (!offline && next && !cursors.includes(next)) setPaging({ key, pops, cursors: [...cursors, next] });
  };
  // The list's filters run after a page is read, so a page can come back empty (a rare search
  // term, a friend's group expenses); keep reading until a row or the end turns up.
  useEffect(() => {
    if (hasMore && items === undefined && pages.every(Boolean)) loadMore();
    // Run again after each page asked for (pages already in the session cache arrive in the same render, so
    // nothing else changes) and when the connection returns.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, items, cursors.length, offline]);
  // Offline there is nothing more to show than the pages on this device, so no "Show more" that could do nothing.
  return { items: useLastDefined(items), hasMore: hasMore && !offline, loadMore, loadingMore };
}
