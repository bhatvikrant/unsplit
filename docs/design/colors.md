# Colours

Source: [src/index.css](../../src/index.css) lines 18–156 (values) and 276–339 (the utilities).
Use the utilities below. Never a raw value, never a Tailwind palette colour, never `var(--x)`
in a `style` prop. Why: the Style page rewrites these tokens at runtime (accent, tint, true
black, owed/owe swap), and each has a separate dark value.

## The app tokens

Nothing else exists. An unlisted colour utility is a bug.

| Utility stem | Role |
| --- | --- |
| `bg` | The page. `body` already has it. |
| `surface` | Cards, dialogs, sheets, popovers, inputs. |
| `surface-2` | One step up from a card: hover rows, icon tiles, neutral chips, skeletons, tracks. |
| `surface-3` | One step up from `surface-2`: its hover, the neutral status chip. |
| `text` | Primary text, titles, values. |
| `text-muted` | Supporting text: descriptions, subtitles, hints under a label. |
| `text-faint` | Tertiary text: placeholders, timestamps, counts, chevrons, icons at rest. |
| `line`, `line-strong` | Hairline dividers; input outlines and sheet handles. |
| `brand`, `brand-hover` | The primary fill and its hover. Links, ticks, selected state. |
| `brand-soft` + `brand-ink` | Tinted brand fill and the text that goes on it. |
| `on-brand` | Text and icons on `brand`. |
| `owed`, `owed-soft` | Money owed to you. |
| `owe`, `owe-soft` | Money you owe. |
| `positive`, `positive-soft` | Status: synced, copied, added. |
| `negative`, `negative-soft` | Status: failed, deleted. |
| `danger` | Field error text and the invalid-input outline. |
| `warning`, `warning-soft`, `warning-ink` | Status: needs attention. `warning-ink` is the text on `warning-soft`. |

Use them with Tailwind's prefixes: `bg-surface-2`, `text-text-muted`, `border-line`,
`bg-brand-soft text-brand-ink`.

Every text token clears 4.5:1 on `bg`, `surface` and `surface-2` in both schemes. Never lower
a text colour with an opacity modifier (`text-text-faint/75`): it drops below 4.5:1.

## What background do I use?

```
What is the element?
 ├── The page itself                       → nothing, body sets it
 ├── A bar pinned over the page            → bg-background (AppShell's header and tab bar only)
 ├── A card on the page                    → the `card` utility (surfaces.md), never bg-surface + shadow by hand
 ├── A dialog, sheet, popover, input       → comes from the component; do not set it
 ├── Something sitting on a card           → bg-surface-2
 │    (hover row, icon tile, neutral chip, progress track, search field)
 ├── Hover of something that is bg-surface-2 → bg-surface-3
 ├── Selected or brand-tinted              → bg-brand-soft with text-brand-ink
 ├── A status chip or banner               → the tone pairs in feedback.md
 └── A filled action                       → use Button; never bg-brand on a div
```

## What text colour do I use?

```
What does the text say?
 ├── An amount with a direction (owed / owe)   → <Money tone=…> (lists.md); never colour it by hand
 ├── An error under a field                    → <Field error=…> (it uses text-danger)
 ├── A sync / copy result                      → text-positive or text-negative
 ├── The main thing on its row                 → text-text
 ├── Explains the main thing                   → text-text-muted
 ├── Could be removed without loss of meaning  → text-text-faint
 │    (timestamp, count, placeholder, chevron, resting icon)
 ├── A link, a tick, the selected tab          → text-brand
 ├── Text on bg-brand-soft                     → text-brand-ink
 └── Text on bg-brand                          → text-on-brand
```

## Owed/owe versus positive/negative

They look the same today and are not the same token.

- `owed` / `owe` colour an amount of money. Style › "Owed / owe colours" swaps them
  (`data-colorset="B"`, index.css:151), because some people read red as "owed to me".
- `positive` / `negative` mean "worked" and "went wrong". They never swap.

```tsx
// Correct: src/pages/Account.tsx:122, a sync status
: [CloudCheck, "Synced", "text-positive"];

// Incorrect: a status that turns terracotta when the person picks colour set B
: [CloudCheck, "Synced", "text-owed"];
```

`--income` and `--expense` are the raw values behind both pairs. Never use `text-income` or
`text-expense`: 0 call sites, and they bypass the swap.

## Borders

`*` already has `border-color: var(--line)` (index.css:360). Write `border-b`, `border-t` or
`divide-y` with no colour class. Add `border-line-strong` only for an outline that must read as
a control edge. Never `border-gray-*`, never `border-border` in app code.

```tsx
// Correct: src/components/common/Misc.tsx:175
<div className="flex items-center justify-between border-b px-4 py-3">

// Incorrect: a colour class the default already provides, in the wrong layer
<div className="flex items-center justify-between border-b border-border px-4 py-3">
```

## shadcn aliases

`background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`,
`destructive`, `border`, `input`, `ring` and the `sidebar-*` set exist so the vendored files in
`src/components/ui` compile. In app code, use the app name. The only aliases app code uses:

| Alias | Where it is allowed |
| --- | --- |
| `ring-ring` | Every hand-built focus ring: `focus-visible:ring-[3px] focus-visible:ring-ring`. |
| `bg-background` | The sticky header and tab bar in `layout/AppShell.tsx`. |
| `bg-destructive text-destructive-foreground` | The swipe-to-delete button (`common/SwipeToDelete.tsx`). Elsewhere use `<Button variant="destructive">`. |
| `fill-foreground`, `fill-muted-foreground`, `text-muted-foreground` | Recharts labels in `pages/Charts.tsx`. |

## Charts

Series colours are `var(--chart-1)` to `var(--chart-5)`, passed through `ChartConfig`
(`src/pages/Charts.tsx:26`). Nothing else exists: a sixth series cycles back to
`--chart-1` (`Charts.tsx:24`). Never pass a hex to Recharts.

## Hue tints (avatars, category tiles)

A tile coloured by hue uses `tint(h)` from `src/components/common/Avatars.tsx:15`, as an inline
`style`. It returns a background and a text colour with a light and a dark value. `CategoryIcon`
and `GroupAvatar` already call it. Never write the `oklch()` yourself.

## The hero is the one exception

The dashboard hero (`src/pages/Dashboard.tsx:84`, `hero-gradient shadow-hero`) puts white text
on the brand gradient, so it uses `text-white`, `bg-black/15`, `bg-white` and three raw hexes.
Those are legal only inside that one `<section>`. Never copy them, and never build a second
hero: one per app is what makes it read as the headline number.

## Known gaps in the code (do not copy)

- `pages/ActivityPage.tsx:92` puts `text-warning` on `bg-warning-soft`. The pair is
  `bg-warning-soft text-warning-ink` (`layout/OfflineBanner.tsx:31`).
- `dialogs/AddExpenseDialog.tsx:517` uses `text-text-faint/75`; `pages/Auth.tsx:119` uses `text-text/80`.
- `components/common/Avatars.tsx:23` holds a five-hex avatar palette for `boring-avatars`.
