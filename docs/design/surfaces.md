# Surfaces: cards, radius, shadow, dividers, focus, touch size

Source: [src/index.css](../../src/index.css) lines 47–58 (shadows, radius), 341–352 (`@theme`),
482–519 (utilities).

## Depth comes from shadows, not borders

A surface is lifted off the page by one of five shadow tokens. Each already contains its own
1px edge, so a `border` on the same element draws a second, harder line.

Shadows: `shadow-card`, `shadow-pop`, `shadow-btn`, `shadow-ring`, `shadow-hero`. Nothing else
exists in app code. Never `shadow-sm`, `shadow-md`, `shadow-lg` or `shadow-xl`: they have one
value for both schemes and vanish on the dark page.

```
What is the surface?
 ├── Floats above the page and closes (dialog, sheet, popover, menu) → shadow-pop (set by the component)
 ├── A card resting on the page                                      → the `card` utility
 ├── A flat control edge (input, form card, radio card)              → shadow-ring
 ├── A filled button                                                 → shadow-btn (set by Button)
 ├── The dashboard hero                                              → shadow-hero (one use)
 └── Sits on a card                                                  → no shadow; bg-surface-2 or a divider
```

Never put a card inside a card. Content on a card is separated with `border-b`, `divide-y` or
a `bg-surface-2` tile.

## Card

Use for a block of content resting on the page. A card with a title is a `Section`
(layout.md); use the bare `card` utility only when there is no title.

`card` (index.css:487) is `background: var(--surface)`, `border-radius: var(--radius-xl)` and
`shadow-card` in one class. There are no variants. Padding is yours: `p-4` for free content,
`px-1` for a list of rows that have their own padding.

```tsx
// Correct: src/pages/Group.tsx:318
<div key={k} className="card p-4">

// Incorrect: rebuilt by hand, with a border the shadow already draws,
// and the shadcn Card component, which has 0 call sites
<Card className="rounded-xl border bg-white shadow-sm p-4">
```

## Radius

`--radius` is 0.625rem (10px) by default. Style › Corners changes it to 0.2rem (`sharp`) or 1rem
(`round`) (index.css:212), and the scale follows: `rounded-sm` ×0.6, `rounded-md` ×0.8,
`rounded-lg` ×1, `rounded-xl` ×1.4, `rounded-2xl` ×1.8.

| Element | Class |
| --- | --- |
| Dialog, bottom sheet (`rounded-t-2xl`), `FormCard` | `rounded-2xl` |
| Card (`card`), popover, menu, 40px tile | `rounded-xl` |
| 32px tile, small button, row hover, sidebar row | `rounded-lg` |
| Menu item, banner, skeleton line, 24px control | `rounded-md` |
| Chip, avatar, progress track, round button | `rounded-full` |
| Button, input, textarea, picker trigger | `rounded-[10px]` (set by the component) |

Rules:

- An inner radius is smaller than the outer one. A 32px tile in a `rounded-xl` card is
  `rounded-lg`, never `rounded-xl`.
- Never write a new `rounded-[Npx]`. The ones that exist are inside shared components
  (`rounded-[10px]` controls, `rounded-[7px]` and `rounded-[14px]` avatar tiles,
  `rounded-[18px]` hero). A fixed pixel radius ignores the Corners setting.

## Dividers

`border-b`, `border-t`, `divide-y`, with no colour class (colors.md). A list inside a card is
`<ul className="divide-y">`. Never use `ui/separator.tsx` (0 call sites) and never `<hr>`.

## Focus ring

Every focusable element shows a neutral grey ring (`--ring`), the same in every accent.

- Shared components already have it.
- A hand-built `<button>`, `<a>` or `<label>` control takes exactly
  `outline-none focus-visible:ring-[3px] focus-visible:ring-ring`.
- Add `focus-visible:ring-inset` when the element touches an edge that clips: a row in a card,
  a tab-bar item, a button in a sheet's top bar. Without it the ring is cut off.
- Never `focus:` in place of `focus-visible:` (a mouse click would leave a ring), and never
  `ring-brand` or `ring-blue-*`: on a brand-tinted row a brand ring cannot be seen.

```tsx
// Correct: src/components/layout/Sidebar.tsx:22
"pressable flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset coarse:min-h-11"

// Incorrect: no ring at all, and a 32px row on touch
"flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium outline-none"
```

## Touch size

`coarse:` is a custom variant for `@media (pointer: coarse)` (index.css:7). Mouse sizes stay
compact; touch sizes grow to 44px.

- Anything tappable is at least 44px tall on touch: `coarse:min-h-11`, or `coarse:size-11` for
  a square. `Button`, `Input`, `Picker`, `DropdownMenuItem` and the dialog close button already do this.
- Rows inside a sheet or `FormCard` are 48px: `min-h-12`.
- A mouse control smaller than 40px adds `relative hit-40` (index.css:513). It grows an
  invisible hit box to 40px without moving the layout. `Button` sizes `xs`, `icon`,
  `icon-xs` and `icon-sm` already include it.
- Never set a fixed height on touch below 44px, and never gate a touch size on a width
  breakpoint (`sm:h-8`): an iPad is wide and still a touch screen. Use `coarse:`.

## Utilities

Nothing else exists.

| Class | Use |
| --- | --- |
| `card` | A resting surface (above). |
| `pressable` | A hand-built tappable element: 160ms transition, scales to 0.97 while pressed. `Button` includes it. |
| `hit-40` | 40px mouse hit area (above). The element must be positioned. |
| `safe-bottom` | Pads the iPhone home-indicator area. Required on anything fixed to the bottom edge. |
| `hero-gradient` | The dashboard hero background. One use. |
| `page-pattern` | The Style page's background pattern. Applied once, in `AppShell`. |
| `no-scrollbar` | Hides the scrollbar of a horizontal chip strip. |
| `tnum` | Tabular figures (typography.md). |

`tint-*` (index.css:494) is defined and has 0 call sites. Use `tint(h)` (colors.md).

## Spacing that repeats

- Card padding: `p-4`. A `Section` header: `px-4 py-3`.
- Between cards in a column: `space-y-4`. Between two page columns: `gap-6`.
- Between an icon or avatar and its label: `gap-2.5` or `gap-3`. Between two buttons: `gap-2`.
- Label to control inside a `Field`: `space-y-1.5` (set by `Field`). Between fields: `space-y-3`
  in a dialog, `space-y-4` on a page.
