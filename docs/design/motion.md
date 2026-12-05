# Motion

Source: [src/index.css](../../src/index.css) lines 56–57 (curves), 504–511 (`pressable`),
607–765 (sheet timing, motion kit, reduced motion). Framer Motion is loaded lazily in
[src/main.tsx](../../src/main.tsx) line 106.

## When to animate

```
What triggers it?
 ├── A keyboard shortcut (⌘K)                         → no animation (the palette has none, index.css:676)
 ├── A press on a control                             → `pressable` only
 ├── Something opening or closing (dialog, menu)      → comes from the component; add nothing
 ├── A row or banner entering or leaving the flow     → <Collapse> or the list's own row animation
 ├── A list getting its data for the first time       → useSettleIn
 ├── A number changing because the person acted       → <RollingNumber>
 └── Anything else                                    → do not animate
```

Never add an entrance to a page or a card: `AppShell` already fades each page in (150ms, 6px
rise), and a second entrance on top made every tab tap feel slower.

## Curves

Two curves. Nothing else exists.

| Token | Value | Tailwind | Framer Motion |
| --- | --- | --- | --- |
| `--ease` | `cubic-bezier(0.23, 1, 0.32, 1)` | `ease-out-strong` | `ease: [0.23, 1, 0.32, 1]` |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | `ease-in-out-strong` | (none; the one use is WAAPI) |

- Default: `ease-out-strong`. Anything entering, leaving or responding to a press uses it,
  because it moves most in its first frames and reads as instant.
- `ease-in-out-strong` is only for something already on screen that moves from A to B: the
  group tabs' underline sliding to the new tab (`NavIndicator`, `pages/Group.tsx:53`).
- Never `ease-in`, never Tailwind's bare `ease-out` or `ease-in-out` in new code, never a new
  `cubic-bezier()`. `ease-out-soft` is the same curve as `ease-out-strong`; use the latter.
- Something dragged uses the one spring: `{ type: "spring", stiffness: 500, damping: 40 }`
  (`common/SwipeToDelete.tsx:76`). A flick (over 300px/s) settles the way it was thrown, either
  direction; a slow drag settles by where it was let go.

## Durations

| What | Duration |
| --- | --- |
| Colour or opacity change on hover or focus | `duration-100` or `duration-150` |
| Press (`pressable`) | 160ms |
| Popover, menu, select opening | 150ms |
| Dialog | 200ms in, 150ms out |
| Page change | 150ms |
| Row entering a list (`settle-row`) | 240ms |
| Banner growing (`Collapse`) | 300ms in, 220ms out |
| Bottom sheet, navigation drawer | 350ms in, 250ms out |

Leaving is always faster than arriving. Never above 350ms for UI. Never animate `width`, `height`, `top`, `left` or `margin` with CSS:
only `transform` and `opacity`. The two height animations that exist (`Collapse`, `ExpenseRow`)
use Framer Motion on purpose, so the rows below slide instead of jumping.

## pressable

Use on a hand-built tappable element (a `<button>`, a `<label>` card, a nav link). `Button`
already includes it; never add it to a `Button`.

No variants. It sets the transition (transform, background, shadow, colour, opacity, 160ms on
`--ease`) and `scale(0.97)` while pressed.

```tsx
// Correct: src/components/layout/AppShell.tsx:61, the tab bar's round button
className="pressable bg-brand shadow-btn -mt-6 flex size-12 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring"

// Incorrect: a hand-rolled press with a different scale, duration and curve
className="bg-brand transition-all duration-300 ease-in-out active:scale-90 ..."
```

## Framer Motion

- Import `m`, never `motion`: `import { m, useReducedMotion } from "framer-motion"`. The app
  runs `<LazyMotion strict>`, and `motion.div` throws under it.
- Every `m.` element branches on reduced motion:
  `transition={reduce ? { duration: 0 } : { duration: 0.3, ease: [0.23, 1, 0.32, 1] }}`
  (`common/Misc.tsx:176`).
- A list that can lose or gain content after first paint wraps it in
  `<AnimatePresence initial={false}>`, so nothing plays for content already there on load.

## Collapse

Use for a banner or block that appears and disappears in normal flow. For a row in a list of
expenses, `ExpenseList` animates its own rows; for an overlay, see overlays.md.

No variants. Props: `open`, `children`.

```tsx
// Correct: src/components/layout/OfflineBanner.tsx:34
<Collapse open={offline || (waiting && (latched || slow))}>

// Incorrect: mounts and unmounts with no transition, so the page below jumps
{offline || s.pending > 0 ? <div className="mb-4 …">…</div> : null}
```

## The motion kit classes

Nothing else exists. All five switch off under `prefers-reduced-motion` (index.css:736).

| Class | What it does | How to use it |
| --- | --- | --- |
| `settle-row` | A row rises 8px into place, 240ms. | Never by hand. Call `useSettleIn(ref, rows, key)` (`lib/useSettleIn.ts`); it adds and removes the class. |
| `bar-grow` | A horizontal bar grows from the left, 450ms. | Add the class and `style={{ "--i": index }}`; the stagger is 35ms per bar, capped at 12. |
| `pop-in` | A springy scale from 0.9, 300ms. | Only for a face joining a split (`dialogs/SplitEditor.tsx:145`). |
| `bell-ring` | One wobble, 900ms. | Only inside `SettledBell`. |
| `pressable` | Above. | |

```tsx
// Correct: src/components/common/ExpenseList.tsx:196, rows rise once, when the data arrives
useSettleIn(listRef, ":scope > section > ul > li", items !== undefined && items.length > 0);

// Incorrect: the class on every row, so the list replays its entrance on each render
<li className="settle-row">
```

## RollingNumber

Use for a formatted number that changes in place because of what the person just did (a chart
total when a bar is tapped). A number that is simply displayed is `Money` (lists.md).

Props: `value` (the formatted string), `className`, `ticks`. Nothing else exists. Pass `ticks`
only where the change follows the person's own action: it plays a sound per changed digit.

```tsx
// Correct: src/pages/Charts.tsx:79
<RollingNumber value={fmt(data[shown].value, currency)} className="text-2xl font-semibold tracking-[-0.02em]" />

// Incorrect: a raw number; RollingNumber takes the formatted string and matches digits from the right
<RollingNumber value={data[shown].value} />
```

## Reduced motion

- CSS: the global block at the end of `index.css` removes movement and keeps short fades. A new
  keyframe class must be added to that block's list, or it will still move.
- Framer Motion: branch on `useReducedMotion()` as above.
- Sound follows the same rule as `ticks`: only after the person's own action.

## Known gaps in the code (do not copy)

- Vaul's sheet curve `ease-[cubic-bezier(0.32,0.72,0,1)]` appears in `ui/sheet.tsx`. It belongs
  to bottom sheets and the navigation drawer only.
