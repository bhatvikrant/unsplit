import { describe, expect, it } from "vitest";
import { feedPages } from "@/lib/activityPages";

// `activity.feed` as the server reads it: newest first, at or after `after`, strictly before `before`.
function feed(times: number[], { before = Infinity, after = 0, limit }: { before?: number; after?: number; limit: number }) {
  const rows = times.filter((t) => t >= after && t < before).sort((a, b) => b - a);
  return { items: rows.slice(0, limit), nextBefore: rows.length > limit ? rows[limit - 1] : null };
}
const read = (times: number[], cursors: number[], range = {}) => feedPages(range, cursors, 4).flatMap((p) => feed(times, p).items);

describe("feedPages", () => {
  it("asks for one page of the range while nothing more is loaded", () => {
    expect(feedPages({ after: 5, before: 9 }, [], 4)).toEqual([{ before: 9, after: 5, limit: 4 }]);
  });

  it("keeps every row on show when an activity comes in above two pages", () => {
    const times = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const first = feed(times, feedPages({}, [], 4)[0]).nextBefore!;
    expect(read(times, [first])).toEqual([10, 9, 8, 7, 6, 5, 4, 3]);
    // Unpinned, the first page would now be 11..8 and the row at 7 in neither page.
    expect(read([...times, 11], [first])).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3]);
  });

  it("reads each row once, inside the date range", () => {
    const times = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    expect(read(times, [7, 3], { after: 2, before: 12 })).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  });
});
