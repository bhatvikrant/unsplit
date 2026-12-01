import { defaultFilter } from "cmdk"

/**
 * cmdk's own match and order for `search`, for a list too long to mount whole (cmdk can only rank
 * rows that are mounted). At each keystroke cmdk sorts the rows already in its list, so rows that
 * score the same keep the order the letter before left them in: ranking a letter at a time gives
 * the same list.
 */
export function rank<T extends { text: string }>(rows: T[], search: string): T[] {
  for (let n = 1; n <= search.length; n++) {
    const typed = search.slice(0, n)
    rows = rows
      .map((row) => ({ row, score: defaultFilter(row.text.trim(), typed) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.row)
  }
  return rows
}
