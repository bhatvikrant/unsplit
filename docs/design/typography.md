# Typography

Source: [src/index.css](../../src/index.css) lines 263–274 (`@theme`), 369–374 (`html`), and
[src/lib/utils.ts](../../src/lib/utils.ts) line 6 (the sizes `twMerge` knows).

## Font

One family: Geist Variable, through `font-sans`. `html` already sets it, with
`font-feature-settings: "cv11", "ss01"` and `font-synthesis: none`. Never add a `font-*` family
class in a component. `font-mono` exists and has 0 call sites in app code: amounts use
`tnum`, not a monospace font.

## Weights

`font-normal` (400), `font-medium` (500), `font-semibold` (600). Nothing else exists.
Never `font-bold`: `font-synthesis: none` is set, so a weight outside what is used is not
faked, and 700 next to 600 titles reads as a second, louder system.

- `font-semibold`: titles, amounts that are the point of a row, the action in a sheet's top bar.
- `font-medium`: labels, names, button text, anything tappable. This is the default for a
  label.
- `font-normal`: body copy and descriptions. It is the inherited weight, so write it only to
  undo a parent's `font-medium`.

## Size scale

These 12 classes are the whole scale. The six named ones fill the gaps between Tailwind's steps.

| Class | Size | Use it for |
| --- | --- | --- |
| `text-caption` | 11px | Uppercase sidebar headings, the `⌘ K` hint. |
| `text-label` | 11.5px | The "settled" chip. |
| `text-xs` | 12px | Hints, descriptions under a label, error text, timestamps. |
| `text-detail` | 12.5px | The second line of an expense row, the hero's small label. |
| `text-footnote` | 13px | `Section` titles, banner text, a sheet's description. |
| `text-sm` | 14px | **The default.** Body text, row labels, buttons, desktop inputs. |
| `text-subhead` | 15px | Rows inside a sheet or `FormCard` on phones (`text-subhead sm:text-sm`). |
| `text-base` | 16px | Inputs on touch screens, `EmptyState` titles. |
| `text-headline` | 17px | Dialog and sheet titles, the logo wordmark. |
| `text-lg` | 18px | The amount field in Settle up. |
| `text-xl` | 20px | The two secondary numbers in the dashboard hero. |
| `text-2xl` | 24px | Page titles from `sm` up (inside `PageHeader`), the chart total. |

```
What is the text?
 ├── A page title               → do not style it: <PageHeader title=…> (layout.md)
 ├── A dialog or sheet title    → do not style it: <DialogTitle> (overlays.md)
 ├── A card title               → do not style it: <Section title=…>
 ├── Typed into a field         → do not style it: Input and Textarea set 16px on touch
 ├── A hint, an error, a time   → text-xs
 └── Default                    → text-sm
```

Rules:

- Never go below `text-caption` (11px) in new code. The two smaller sizes that exist (10px
  month labels in `ExpenseRow`, 10.5px tab-bar labels) are fixed parts of those components.
- Never write `text-[13px]`, `text-[15px]` or any size the scale already has a name for.
- Arbitrary sizes exist only for display numbers: `text-[28px]` (phone page title in
  `PageHeader`) and `text-[26px]` to `text-[44px]` (the hero amounts and the amount field in
  Add expense). Do not add another.
- A text input must be 16px on a touch screen, or iOS Safari zooms the page on focus and does
  not zoom back. `Input` and `Textarea` do this with `text-base pointer-fine:text-sm`. Never
  pass `text-sm` or `text-xs` to them. To change a field's size, change both:
  `className="tnum text-lg font-semibold pointer-fine:text-lg"` (`dialogs/SettleUpDialog.tsx:244`).
- A new named size needs two edits: `--text-<name>` in `index.css` and the name in the
  `twMerge` list in `src/lib/utils.ts:6`. Without the second, `cn("text-footnote", "text-text")`
  treats the size as a colour and drops it.

```tsx
// Correct: src/components/common/Misc.tsx:191
<h2 className="text-text text-footnote font-semibold">{title}</h2>

// Incorrect: an arbitrary size that already has a name, and a weight that does not exist
<h2 className="text-[13px] font-bold">{title}</h2>
```

## Numbers

Every amount, count or date that sits in a column or changes in place gets tabular figures.

- An amount of money: `<Money>` (lists.md). It adds `tnum whitespace-nowrap` itself.
- Any other number: add the class `tnum` (`index.css:487`). `tabular` is an alias; use `tnum`.
- A number in an `Input`: `<Input inputMode="decimal" className="tnum" />`
  (`dialogs/SplitEditor.tsx:204`).

Why: proportional digits make a column of amounts ragged, and a total that changes from
`$11.11` to `$88.88` shifts everything to its right.

## Tracking and leading

Body text takes no tracking and no leading class. The values that exist, each tied to a size:

| Class | Where |
| --- | --- |
| `tracking-[-0.03em]` | Hero amounts, 26px to 44px. |
| `tracking-[-0.02em]` | Page titles and 20px to 24px numbers. |
| `tracking-[-0.015em]` | Dialog and sheet titles (17px). |
| `tracking-[0.06em] uppercase` | `text-caption` group headings in the sidebar. |
| `leading-none` | A single-line number or title that must not add height to its row. |
| `leading-tight` | Page titles and two-line name blocks. |
| `leading-snug` | Tooltip and popover explanations. |

Never put negative tracking on text under 17px, and never positive tracking on anything that is
not uppercase.

## Wrapping

- `h1`, `h2`, `h3` get `text-wrap: balance` from `index.css:492`. Do not add it by hand.
- `body` has `overflow-wrap: break-word`, so a long unbroken string wraps. A number must not:
  that is why `Money` is `whitespace-nowrap`.
- A name or label that can be long sits in a `min-w-0` flex child with `truncate`
  (`<span className="min-w-0 truncate text-sm font-medium">`, `pages/Group.tsx:200`). Without
  `min-w-0` the flex child will not shrink and the row pushes the page wider.

## Known gaps in the code (do not copy)

- Uppercase group headings come in three spellings: `text-caption font-semibold tracking-[0.06em]`
  (`layout/Sidebar.tsx`), `text-xs font-medium tracking-wide` (`dialogs/FormRows.tsx:15`) and
  `text-xs font-semibold tracking-wide` (`pages/Account.tsx:67`). Inside a `FormCard`, pass
  `title` and let the component draw it.
- `tracking-tight` appears on four titles outside the app shell (logo, landing, auth, privacy).
  In app pages the title comes from `PageHeader`.
