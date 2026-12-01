import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("lets a later shadow replace a theme shadow, and keeps the focus and dark-only shadows beside it", () => {
    expect(cn("shadow-btn", "shadow-[0_1px_2px_rgba(0,0,0,0.15)]")).toBe("shadow-[0_1px_2px_rgba(0,0,0,0.15)]");
    // Class strings the app already has: Tailwind scans this file too, and a made-up class would ship as a rule.
    expect(cn("shadow-ring focus-within:shadow-[0_0_0_2px_var(--text-muted),0_0_0_4px_var(--line-strong)]", "shadow-none dark:not-focus-within:shadow-ring")).toBe("focus-within:shadow-[0_0_0_2px_var(--text-muted),0_0_0_4px_var(--line-strong)] shadow-none dark:not-focus-within:shadow-ring");
  });

  // A shadow token added to index.css and not to utils.ts merges as a colour again: `shadow-none` then loses to it.
  it("knows every shadow token of the theme", () => {
    const css = readFileSync(new URL("../../src/index.css", import.meta.url), "utf8");
    // shortcut: every --shadow-* property of the file counts, theme token or not, so one that is not a token has to be listed too; read the @theme blocks only if that ever gets in the way. A name written with a CSS escape (--shadow-1\.5) is not read.
    const names = new Set([...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/--shadow-([\w-]+)\s*:/g)].map((m) => m[1]));
    expect(names.size).toBeGreaterThan(0);
    for (const name of names) expect(cn(`shadow-${name}`, "shadow-none"), name).toBe("shadow-none");
  });
});
