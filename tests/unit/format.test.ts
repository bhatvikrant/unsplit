import { describe, expect, it } from "vitest";
import { errorMessage, firstName, formatDate, monthShort, relativeTime } from "@/lib/format";
import { UNKNOWN_ERROR } from "@/offline/types";

const thisYear = new Date().getFullYear();
const at = (y: number, m: number, d: number, h = 15, min = 14) => new Date(y, m - 1, d, h, min).getTime();

describe("firstName", () => {
  it("skips a leading emoji and stray spaces", () => {
    expect(firstName("Sam Lee")).toBe("Sam");
    expect(firstName("🦊 Fox")).toBe("Fox");
    expect(firstName("  Sam   Lee ")).toBe("Sam");
    expect(firstName("王秀英")).toBe("王秀英");
    expect(firstName("🦊")).toBe("🦊");
  });
});

describe("formatDate", () => {
  it("reads day first", () => {
    expect(formatDate(at(thisYear, 10, 19))).toBe("19 Oct");
    expect(formatDate(at(2024, 10, 19))).toBe("19 Oct 2024");
    expect(formatDate(at(2026, 10, 19), "monthDay")).toBe("19 Oct");
    expect(formatDate(at(2026, 10, 19), "long")).toBe("Monday, 19 October 2026");
    expect(formatDate(at(2026, 10, 19), "weekday")).toBe("Monday, 19 October");
    expect(formatDate(at(2026, 10, 19), "time")).toBe("19 Oct 2026 at 3:14 PM");
  });
  it("gives the short month for list labels", () => {
    expect(monthShort(at(2026, 10, 19))).toBe("Oct");
    expect(monthShort(at(2026, 1, 2))).toBe("Jan");
  });
});

describe("relativeTime", () => {
  it("is relative today and day-first otherwise", () => {
    expect(relativeTime(Date.now() - 5 * 60_000)).toMatch(/ago$/);
    const y = new Date();
    y.setDate(y.getDate() - 1);
    y.setHours(9, 5, 0, 0);
    expect(relativeTime(y.getTime())).toBe("Yesterday at 9:05 AM");
    expect(relativeTime(at(2024, 3, 7))).toBe("7 Mar 2024");
  });
});

describe("errorMessage", () => {
  it("shows what the server said, and nothing of a fault it hides", () => {
    expect(errorMessage({ data: "Group not found" })).toBe("Group not found");
    expect(errorMessage(new Error("[CONVEX M(expenses:add)] [Request ID: abc123] Server Error\nUncaught Error: Amount must be positive\n    at handler"))).toBe("Amount must be positive");
    // production hides the detail: only the function name and a request id are left
    expect(errorMessage(new Error("[CONVEX M(expenses:add)] [Request ID: abc123] Server Error\n  Called by client"))).toBe(UNKNOWN_ERROR);
    expect(errorMessage("nope")).toBe(UNKNOWN_ERROR);
  });
});
