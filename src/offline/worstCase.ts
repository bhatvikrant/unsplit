/**
 * Dev only (break-ui): rewrites what the server sends into the worst realistic data, at the one
 * boundary every screen reads through (`useQuery` in ./context). The real values keep their shape;
 * names, emails, descriptions and amounts are swapped for ones that break layouts. Picked with the
 * toggle at the bottom of the screen (DataToggle) or `?data=worst` / `?data=empty`; kept for the tab.
 * Limits are the server's: names and group names 80 characters, descriptions 200.
 */
export type DataMode = "demo" | "worst" | "empty";

const KEY = "unsplit:data";

let mode: DataMode | undefined;

/** Read once per page load: switching reloads the page (DataToggle). */
export function dataMode(): DataMode {
  if (mode) return mode;
  const p = new URLSearchParams(location.search).get("data");
  if (p === "demo" || p === "worst" || p === "empty") sessionStorage.setItem(KEY, p);
  const m = sessionStorage.getItem(KEY);
  return (mode = m === "worst" || m === "empty" ? m : "demo");
}

const PEOPLE = [
  "Aleksandra Wiśniewska-Kowalczyk",
  "Jo",
  "Christopher Alexander Montgomery III",
  "王秀英",
  "🦊 Fox",
  "Đặng Thị Ngọc Hân",
  "J",
  "نور الهدى عبد الرحمن",
  "Konstantin Maximilian Oberhauser-Wettstein von Hohenberg-Liechtenau",
  "dana",
];
const EMAILS = ["bartholomew.fitzgerald@northwind-industries-holdings.example.com", "a@b.test", "first.last+billing-notifications@example.com", undefined];
const GROUPS = [
  "Lisbon → Porto road trip with the whole extended family, summer 2026 (v2)",
  "Wohngemeinschaftsnebenkostenabrechnung",
  "Flat",
  "Paramètres de confidentialité et de sécurité",
  "東京旅行",
];
const DESCRIPTIONS = [
  "Dinner at Restaurante O Pescador: seafood platter, two bottles of vinho verde and dessert for the whole table",
  "Tip",
  "IMG_20250914_183022_HDR_portrait_edited_edited.HEIC",
  "Airbnb https://example.com/rooms/9f8e7d6c5b4a?check_in=2026-07-01&guests=6&adults=4&children=2",
  "Супермаркет «Перекрёсток»",
  "<b>Groceries</b> &amp; **snacks**",
];
const LONG_TEXT =
  "Wifi: Northwind-Guest-5G / password on the fridge. Check-in https://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved after 15:00, keys in the lockbox (code 4471).";
/** Amounts in the hundreds of thousands to millions: a house deposit, a year of rent, a company trip. */
const SCALE = 10_007;

const pick = <T,>(list: T[], id: unknown) => {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
};

const isRecordOfAmounts = (v: Record<string, unknown>) => {
  const keys = Object.keys(v);
  return keys.length > 0 && keys.every((k) => /^[A-Z]{3}$/.test(k) && typeof v[k] === "number");
};

function worsen(v: unknown, key = ""): unknown {
  if (Array.isArray(v)) return v.map((x) => worsen(x));
  if (typeof v === "number") return /Minor$|^myNet$/.test(key) ? v * SCALE : v;
  if (!v || typeof v !== "object") return v;
  const o = v as Record<string, unknown>;
  if (isRecordOfAmounts(o)) return Object.fromEntries(Object.entries(o).map(([k, n]) => [k, (n as number) * SCALE]));
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(o)) out[k] = worsen(x, k);
  const person = "isPlaceholder" in o || "userId" in o;
  if (typeof o.name === "string" && (o._id || o.userId)) out.name = person ? pick(PEOPLE, o.userId ?? o._id) : pick(GROUPS, o._id);
  if ("email" in o && o._id) out.email = pick(EMAILS, o._id);
  // Some people's photo fails to load; the rest have none.
  if ("isPlaceholder" in o) out.image = pick([undefined, undefined, "https://example.test/avatar-404.jpg"], o._id);
  if ("coverUrl" in o && o._id) out.coverUrl = pick([null, null, "https://example.test/cover-404.jpg"], o._id);
  if (typeof o.groupName === "string" && o.groupId) out.groupName = pick(GROUPS, o.groupId);
  if (typeof o.deletedByName === "string") out.deletedByName = PEOPLE[0];
  if (typeof o.description === "string") out.description = pick(DESCRIPTIONS, o._id ?? o.description);
  if (typeof o.whiteboard === "string") out.whiteboard = LONG_TEXT;
  if (typeof o.content === "string") out.content = LONG_TEXT;
  if (typeof o.notes === "string") out.notes = LONG_TEXT;
  return out;
}

/** Every list a query returns, emptied: the `page` of a paginated read, a feed's `items`, a plain list. */
function empty(v: unknown): unknown {
  if (Array.isArray(v)) return [];
  if (!v || typeof v !== "object") return v;
  const o = { ...(v as Record<string, unknown>) };
  if (Array.isArray(o.page)) o.page = [];
  if (Array.isArray(o.items)) o.items = [];
  return o;
}

// Same input, same output object: useSyncExternalStore needs a stable snapshot.
const cache = new WeakMap<object, unknown>();

export function applyDataMode<T>(value: T, many = false): T {
  const mode = dataMode();
  if (mode === "demo" || !value || typeof value !== "object") return value;
  const hit = cache.get(value);
  if (hit !== undefined) return hit as T;
  const one = (x: unknown) => (x && typeof x === "object" ? (mode === "worst" ? worsen(x) : empty(x)) : x);
  const out = many ? (value as unknown[]).map(one) : one(value);
  cache.set(value, out);
  return out as T;
}
