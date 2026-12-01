import { describe, expect, it } from "vitest";
import { rank } from "@/components/ui/picker-rank";

const rows = ["Africa/Porto-Novo", "America/Port-au-Prince", "Arctic/Longyearbyen", "Europe/London", "Pacific/Ponape", "Pacific/Port_Moresby"].map((text) => ({ text }));
const texts = (search: string) => rank(rows, search).map((r) => r.text);

describe("rank", () => {
  it("leaves the list alone while nothing is typed", () => {
    expect(rank(rows, "")).toBe(rows);
  });

  it("orders as cmdk does: best score first, equal scores as the letter before left them", () => {
    // "po" scores the four P rows the same; "p" had put the two that start with it first.
    expect(texts("po")).toEqual(["Pacific/Ponape", "Pacific/Port_Moresby", "America/Port-au-Prince", "Africa/Porto-Novo", "Europe/London"]);
    expect(texts("por")).toEqual(["Pacific/Port_Moresby", "America/Port-au-Prince", "Africa/Porto-Novo"]);
    // Real rows end in a space (label + " " + keywords); cmdk scores them trimmed, so the "a" that ends Bratislava ends the text and ranks it first.
    expect(rank([{ text: "Europe/Belgrade " }, { text: "Europe/Bratislava " }], "a").map((r) => r.text.trim())).toEqual(["Europe/Bratislava", "Europe/Belgrade"]);
  });

  it("drops what does not match", () => {
    expect(texts("lon")).toEqual(["Arctic/Longyearbyen", "Europe/London"]);
    expect(texts("zz")).toEqual([]);
  });
});
