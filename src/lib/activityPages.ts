/**
 * The `activity.feed` ranges for the pages on show, newest first. The feed grows at the top, so
 * once there is a second page the first is pinned to the range it had (`after`): a new activity
 * would otherwise push its last row into no page at all. Later pages cannot gain a row.
 */
export function feedPages(range: { after?: number; before?: number }, cursors: number[], size: number) {
  return [range.before, ...cursors].map((before, i) =>
    // shortcut: the server reads 100 rows at most (and walks 300 under a kind filter), so the pinned page loses its oldest rows again once that many activities sit above them; page from both ends if a feed gets that busy while it is open.
    i === 0 && cursors.length > 0 ? { before, after: cursors[0], limit: 100 } : { before, after: range.after, limit: size },
  );
}
