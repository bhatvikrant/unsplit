import { useQuery } from "@/lib/convex";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigationType } from "react-router";
import { api } from "@convex/_generated/api";
import { formatMoney } from "@convex/lib/money";

export function useMe() {
  return useQuery(api.users.me);
}

/** My groups without the ones I archived. `keep` is one that stays listed: the group a form is open on. */
export function useGroups(keep?: string) {
  const all = useQuery(api.groups.list);
  return useMemo(() => all?.filter((g) => !g.archived || g._id === keep), [all, keep]);
}

/** My friends without the ones I archived; `keep` as in `useGroups`. */
export function useFriends(keep?: string) {
  const all = useQuery(api.friends.list);
  return useMemo(() => all?.filter((f) => !f.archived || f.user._id === keep), [all, keep]);
}

/** Formats money in the browser's locale. No subscriptions: every amount on screen uses this. */
export function useFormatMoney() {
  const locale = typeof navigator !== "undefined" ? navigator.language : "en-US";
  return useCallback(
    (minor: number, currency: string, opts?: { signDisplay?: "auto" | "never" | "always" | "exceptZero" }) =>
      formatMoney(minor, currency, { locale, signDisplay: opts?.signDisplay }),
    [locale],
  );
}

export function useDefaultCurrency(): string {
  const me = useMe();
  return me?.defaultCurrency ?? "USD";
}

/**
 * The last defined value: when a query's arguments change (a new search, another month) the new
 * result is `undefined` for a moment, and showing the previous one is better than a skeleton flash.
 */
export function useLastDefined<T>(value: T | undefined): T | undefined {
  // State set during render: React re-runs this component at once, before rendering children.
  const [last, setLast] = useState(value);
  if (value !== undefined && value !== last) setLast(value);
  return value ?? last;
}

/**
 * How many Back or Forward moves landed on another history entry while the caller stayed mounted:
 * two visits of one route (the palette while on the page, the Back button's list) share an
 * instance. Used as a key, or compared, it starts the entry arrived at from what that entry kept,
 * in the commit where the scroll is restored (ScrollRestoration in App.tsx). A link to the page
 * while on it does not count: the page stays as it is.
 */
export function usePopCount() {
  const { key } = useLocation();
  const pop = useNavigationType() === "POP";
  const [seen, setSeen] = useState({ key, n: 0 });
  if (seen.key !== key) setSeen({ key, n: seen.n + (pop ? 1 : 0) });
  return seen.n;
}

/** The tab's title while this page is open ("Profile · UnSplit"); back to "UnSplit" when it leaves. */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} · UnSplit`;
    return () => {
      document.title = "UnSplit";
    };
  }, [title]);
}
