# UnSplit design system

Warm stone neutrals, one brand colour (forest green by default), and two money colours that
read at a glance: owed to you, owed by you. Surfaces are separated by layered shadows, not solid
borders. Buttons, inputs, pickers, rows and menu items are 44px tall on a touch screen, and
every modal is a bottom sheet on a phone. Motion is short and uses one strong ease-out curve.

Read this file before any UI work, then load only the topic files the task needs.

## The three rules that apply everywhere

1. **Semantic tokens only.** Components use the Tailwind utilities generated from the semantic
   tokens in [src/index.css](src/index.css) (`bg-surface`, `text-text-muted`, `shadow-card`).
   Never a hex, `rgb()`, `oklch()` or Tailwind palette colour (`bg-green-600`, `text-gray-500`)
   in a component. Why: the Style page (`src/lib/theme.ts`) changes the accent, the page tint,
   true black, the corner radius and the owed/owe colours at runtime by rewriting these tokens.
   A raw value stays the stock colour when everything around it changes, and it has no dark value.
2. **Use the shared component before writing markup.** A page is `PageHeader` + `Section` cards +
   `Button`, `Field`, `Picker`, `Money`. If a shared component covers the case, a hand-built
   copy is a bug: it misses the 44px touch size, the phone sheet, or the focus ring.
3. **The listed variants are the whole set.** Each topic file lists every variant and size that
   exists. An unlisted one is a bug, not an option. If the design needs one, stop and ask.

## Layers of colour names

| Layer | Example | Who uses it |
| --- | --- | --- |
| Raw values | `#1f7a55`, `rgba(27, 26, 23, 0.07)` | Only the `:root` and `.dark` blocks of `src/index.css` |
| App tokens | `bg-surface`, `text-text-faint`, `bg-brand-soft`, `text-owed` | Everything under `src/pages`, `src/components/common`, `dialogs`, `layout` |
| shadcn aliases | `bg-background`, `text-muted-foreground`, `bg-accent` | Only the vendored files in `src/components/ui` |

The aliases point at the same values (`--muted-foreground` is `--text-muted`). App code uses the
app names so one role has one name in a diff. Details and the allowed exceptions: [colors.md](docs/design/colors.md).

## Index

| File | Load it when you |
| --- | --- |
| [docs/design/colors.md](docs/design/colors.md) | pick any background, text, border, money or status colour |
| [docs/design/typography.md](docs/design/typography.md) | set a font size, weight, tracking, or show a number |
| [docs/design/surfaces.md](docs/design/surfaces.md) | build a card, choose a radius, shadow, divider, focus ring or touch size |
| [docs/design/motion.md](docs/design/motion.md) | animate anything, or add a pressed or entering state |
| [docs/design/buttons.md](docs/design/buttons.md) | add a button, an icon button or a link that looks like one |
| [docs/design/forms.md](docs/design/forms.md) | add a field, an input, a switch, a checkbox or a radio choice; it has the "which control" tree |
| [docs/design/pickers.md](docs/design/pickers.md) | add a pick-one list, a currency or category picker, or grouped form rows |
| [docs/design/overlays.md](docs/design/overlays.md) | open a dialog, a bottom sheet or a confirmation; it has the "which overlay" tree |
| [docs/design/popovers.md](docs/design/popovers.md) | add a popover, a phone drawer, a menu, an info hint or a side sheet |
| [docs/design/feedback.md](docs/design/feedback.md) | show a toast, an error, a loading or empty state, a banner or a status chip |
| [docs/design/layout.md](docs/design/layout.md) | build or change a page, its header, sections, tabs or the app shell |
| [docs/design/settings.md](docs/design/settings.md) | add a row to a settings page or to the Account menu |
| [docs/design/lists.md](docs/design/lists.md) | show amounts, balances, avatars, category icons or a list of rows |

## Which component, in one tree

```
What are you adding?
 ├── A question before a delete or anything final → useConfirm()            (overlays.md)
 ├── An action                                    → Button                  (buttons.md)
 ├── A modal form or modal content                → Dialog from ui/responsive-dialog (overlays.md)
 ├── A value the person types                     → Field + Input / Textarea (forms.md)
 ├── A value the person picks                     → Picker, Switch, Checkbox (forms.md, pickers.md)
 ├── An amount of money                           → Money / BalanceChip     (lists.md)
 ├── A person or a group                          → UserAvatar / GroupAvatar (lists.md)
 ├── A block of content on a page                 → Section                 (layout.md)
 ├── A row in a settings page                     → settings.md
 ├── "Loading", "nothing here", "it failed"       → RowSkeleton, EmptyState, toast.error (feedback.md)
 └── Anything else                                → read the topic file before writing markup
```

## Files in `src/components/ui` that the app does not use

`badge.tsx`, `card.tsx`, `table.tsx`, `scroll-area.tsx` and `separator.tsx` have 0 imports.
`dialog.tsx`, `alert-dialog.tsx` and `select.tsx` are imported only by the wrappers
(`responsive-dialog.tsx`, `ConfirmDialog.tsx`, `picker.tsx`). Never import any of these eight
from a page: the topic files name what to use instead.

## Checks before you finish

- `grep -nE '#[0-9a-fA-F]{3,8}|rgba?\(|oklch\(' <your file>` returns nothing.
- Every `<button>` you wrote by hand has `type="button"`, `outline-none`,
  `focus-visible:ring-[3px] focus-visible:ring-ring`, and is 44px on touch (`coarse:min-h-11`).
- The screen was opened at 375px wide and in dark mode.
