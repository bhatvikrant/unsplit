import { DEFAULT_STYLE } from "@convex/lib/users";
import type { Style } from "@convex/schema";

/**
 * Each accent in two strengths, because it is used both ways round: as the fill under button text and as
 * text (the active tab, links) on the page. On the light page the darker one with white text; on the dark
 * page the brighter one with ink text. Every pairing is at least 4.5:1, measured on the stone page, a tinted
 * one and the raised surface (a step darker than UnMoney's, whose page is white). index.css derives the rest
 * of the brand family (hover, soft, ink, hero) from --brand; "green" is the stock brand, left to index.css.
 */
export const ACCENTS: Record<Style["accent"], { label: string; light: string; dark: string }> = {
  // in the order UnMoney and UnFuel show theirs (Ink, Coral, Amber, a green, Sky, Iris): the Style page walks this list
  ink: { label: "Ink", light: "oklch(0.25 0.005 80)", dark: "oklch(0.93 0.005 80)" },
  coral: { label: "Coral", light: "oklch(0.56 0.2 25)", dark: "oklch(0.68 0.2 25)" },
  amber: { label: "Amber", light: "oklch(0.55 0.17 60)", dark: "oklch(0.67 0.17 60)" },
  green: { label: "Forest", light: "#1f7a55", dark: "#3fb47a" },
  sky: { label: "Sky", light: "oklch(0.54 0.19 255)", dark: "oklch(0.66 0.19 255)" },
  iris: { label: "Iris", light: "oklch(0.56 0.2 290)", dark: "oklch(0.68 0.2 290)" },
};
/** Page tints: a hue for the neutral surfaces (index.css, [data-tint]). No hue is the stock stone. */
export const TINTS: Record<Style["tint"], { label: string; hue?: number }> = {
  plain: { label: "Plain" },
  sand: { label: "Sand", hue: 80 },
  sage: { label: "Sage", hue: 155 },
  mist: { label: "Mist", hue: 245 },
  rose: { label: "Rose", hue: 10 },
};
/** What is drawn behind the cards; each key is a [data-pattern] rule in index.css. */
export const PATTERNS: Record<Style["pattern"], string> = { none: "None", dots: "Dot grid", grid: "Graph paper", ruled: "Ruled", hatch: "Hatch", hatchrev: "Hatch reverse", grain: "Grain", waves: "Waves", plus: "Crosses", glow: "Glow" };
/** Corner roundness; each key but "soft" (the stock radius) is a [data-corners] rule in index.css. */
export const CORNERS: Record<Style["corners"], string> = { sharp: "Sharp", soft: "Soft", round: "Round" };

/** Object.keys with the key type kept, for walking the tables above. */
export const keysOf = Object.keys as <K extends string>(o: Record<K, unknown>) => K[];

/** This device's copy of the look, so the first paint (index.html) and the signed-out pages match the account's. */
const KEY = "unsplit:style";
let current: Style = (() => {
  try {
    return { ...DEFAULT_STYLE, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULT_STYLE;
  }
})();

/** A CSS colour as #rrggbb, for the theme-color tag (browsers differ on what they parse there). */
function hexOf(color: string, fallback: string) {
  const c = document.createElement("canvas").getContext("2d");
  if (!c) return fallback;
  c.fillStyle = fallback;
  c.fillStyle = color; // a colour the canvas cannot read leaves the fallback in place
  c.fillRect(0, 0, 1, 1);
  return "#" + [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((n) => n.toString(16).padStart(2, "0")).join("");
}

/** Draws a look on <html>; with no argument, the last one again (the system scheme changed). */
export function applyTheme(style: Style = current) {
  current = style;
  const root = document.documentElement;
  const hue = TINTS[style.tint]?.hue;
  if (hue === undefined) delete root.dataset.tint;
  else {
    root.dataset.tint = "";
    root.style.setProperty("--tint-h", String(hue));
  }
  root.dataset.pattern = style.pattern;
  root.dataset.corners = style.corners;
  // only the dark theme has rules for it, so it can stay on while the page is light
  if (style.trueBlack) root.dataset.black = "";
  else delete root.dataset.black;
  // only B has a rule (index.css): unset, or a look saved before the choice existed, is A
  if (style.colorSet === "B") root.dataset.colorset = "B";
  else delete root.dataset.colorset;
  const dark = style.theme === "dark" || (style.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
  // a value this build does not know (cached by a newer one) draws as the stock look
  const accent = ACCENTS[style.accent] ?? ACCENTS.green;
  if (accent === ACCENTS.green) {
    delete root.dataset.accent;
    root.style.removeProperty("--brand");
  } else {
    root.dataset.accent = style.accent;
    root.style.setProperty("--brand", dark ? accent.dark : accent.light);
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(style));
  } catch {
    /* storage unavailable: the first paint follows the system */
  }
  // every theme-color tag, including the light/dark ones in index.html, so the browser's bar matches the page as painted
  const bar = hexOf(getComputedStyle(document.body).backgroundColor, dark ? "#131210" : "#f6f5f1");
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) meta.content = bar;
}
