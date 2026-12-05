# Buttons

Source: [src/components/ui/button.tsx](../../src/components/ui/button.tsx).

## Button

Use for an action. Navigation that looks like a button is a `Button asChild` wrapping a
router `<Link>`. A row that opens something inside a form card is a `RowButton` (forms.md).
The primary action of a phone sheet is a `SheetAction` (overlays.md).

Variants: `default`, `outline`, `secondary`, `ghost`, `destructive`, `link`. Nothing else
exists. An unlisted variant is a bug, not an option.

- `default`: the most important action of its region. Omit the prop; never write
  `variant="default"`. One per region: one in the top bar, one in a page header, one in a
  dialog footer, one in an empty state. Two filled buttons side by side means neither is primary.
- `outline`: any other action. **This is what you pick when unsure.** 23 call sites.
- `secondary`: the second action beside a `default` button in `PageHeader` `actions`, and the
  button that commits a small inline form inside a `Section` (Invite, Save whiteboard, Scan).
- `ghost`: Cancel in a dialog footer, the back link, icon-only actions inside a row, and
  low-weight text actions in a list of actions.
- `destructive`: a delete or anything that cannot be undone. Always `size="sm"`, always behind
  `await confirm(…)` (overlays.md). 2 call sites, both in a "Danger zone" row.
- `link`: defined, 0 call sites. Do not use it; an inline text link is a router `<Link>` with
  `text-brand`.

```
Is it destructive, or hard to undo?
 ├── Yes → variant="destructive" size="sm", and await confirm() before acting
 └── No
      ├── Is it the single most important action of its region?
      │    └── Yes → no variant prop (default)
      ├── Is it Cancel, Back, or an icon-only action inside a row?
      │    └── Yes → variant="ghost"
      ├── Does it sit beside a default button in PageHeader actions,
      │   or commit an inline form inside a Section?
      │    └── Yes → variant="secondary"
      └── Default → variant="outline"
```

```tsx
// Correct: src/pages/Group.tsx:156
<Button onClick={() => dialogs.addExpense({ groupId })}>
  <Plus /> Add expense
</Button>
<Button variant="secondary" onClick={() => dialogs.settleUp({ groupId })}>
  <HandCoins /> Settle up
</Button>

// Incorrect: two primaries, a variant that does not exist, and a hand-sized icon
<Button variant="default" onClick={…}><Plus className="h-4 w-4 mr-2" /> Add expense</Button>
<Button variant="primary" onClick={…}>Settle up</Button>
```

## Sizes

Sizes: `default`, `sm`, `lg`, `xs`, `icon`, `icon-sm`, `icon-xs`, `icon-lg`. Nothing else exists.

| Size | Mouse height | Use |
| --- | --- | --- |
| `default` | 36px | Page headers, dialog footers, the top bar, empty states. Omit the prop. |
| `sm` | 32px | Any button inside a card, a row, a banner or a `Section`. 27 call sites. |
| `lg` | 40px | The landing page's call to action, and a full-width submit in a phone sheet. |
| `xs` | 24px | A button that appears on row hover (`pages/Dashboard.tsx:261`). |
| `icon` | 36px square | Icon-only, standing alone (top bar, a field's trailing action). |
| `icon-sm` | 32px square | Icon-only, inside a row or a card header. |
| `icon-xs`, `icon-lg` | 24px, 40px square | Defined, 0 call sites. Do not use them. |

```
Is the button icon-only?
 ├── Yes
 │    ├── Inside a row or card header → size="icon-sm"
 │    └── Otherwise                   → size="icon"
 └── No
      ├── Inside a card, row, banner or Section → size="sm"
      └── Default                               → no size prop
```

Every size becomes 44px on a touch screen (`coarse:min-h-11` or `coarse:size-11`). Never pass
`h-*` or `py-*` to a `Button` to make it taller or shorter; the one exception in the code is
`h-11` on a full-width phone submit (`pages/ActivityPage.tsx:488`).

## Rules for every Button

- **Type.** `Button` renders `type="button"`. A button that submits its form must say
  `type="submit"`. Why: a bare button inside a `<form>` used to submit it by accident.
- **Icons.** Put the lucide icon as a direct child, before the label, with no class:
  `<Plus /> Add expense`. `Button` sizes it to 16px (12px in `xs`) and sets the gap. Never add
  `size-4`, `h-4 w-4` or `mr-2`.
- **Icon-only buttons** always have `aria-label`.
- **Busy state.** Disable the button and change its label with `BusyLabel`
  (`common/Misc.tsx:119`): `<BusyLabel busy={form.busy} idle="Add friend" pending="Adding…" />`.
  Both labels take the same space, so the button keeps the width of the longer one and the
  footer doesn't shift; a bare ternary resizes the button on every press.
  A spinner replaces the icon, never the label: `<Loader2 className="animate-spin" />`.
- **Links.** `asChild` with a single `<Link>` child. Never `onClick={() => navigate(…)}` on a
  `Button`: it cannot be opened in a new tab.
- **Colour overrides.** Never pass `bg-*` or `text-*` to change a variant's fill. The only two
  buttons that do are inside the dashboard hero (colors.md). `text-text-muted` or
  `text-text-faint` on a `ghost` button to quiet it is allowed.
- **Width.** Buttons are as wide as their content. `w-full` is only for the single submit of a
  narrow form.

```tsx
// Correct: src/components/common/Misc.tsx:41, a link that looks like a button
<Button variant="ghost" size="sm" asChild className="text-text-muted -ml-2.5 min-w-0 shrink coarse:pl-1.5">
  <Link to={back.to}>
    <ChevronLeft className="size-5" /> <span className="truncate">{back.label}</span>
  </Link>
</Button>

// Incorrect: a raw <a> styled by hand, with no press state, focus ring or touch size
<Link to={back.to} className="text-sm text-gray-500 hover:underline">← {back.label}</Link>
```

## Dialog footers

Cancel is `ghost` and comes first; the action is `default` and comes last. On phones the
footer is replaced by the sheet's top bar when `action` is given (overlays.md).

```tsx
// Correct: src/components/dialogs/AddFriendDialog.tsx:27
<Button type="button" variant="ghost" onClick={onClose}>
  Cancel
</Button>
<Button type="button" disabled={!form.canSubmit} onClick={() => void form.submit()}>
  <BusyLabel busy={form.busy} idle="Add friend" pending="Adding…" />
</Button>

// Incorrect: Cancel as loud as the action, and the action first
<Button onClick={submit}>Add friend</Button>
<Button variant="outline" onClick={onClose}>Cancel</Button>
```

## When a raw `<button>` is right

Only for a control `Button` cannot be: a whole row (`RowButton`, sidebar rows), a tab, a
swatch, a trigger that shows a value. It then takes all of this by hand (surfaces.md):
`type="button"`, `pressable`, `outline-none focus-visible:ring-[3px] focus-visible:ring-ring`,
and `coarse:min-h-11`. If it is a rectangle with a label, it is a `Button`.

## Known gaps in the code (do not copy)

- The top bar pairs `outline` with the primary (`layout/TopBar.tsx:81`) while page headers pair
  `secondary` with it (`pages/Group.tsx:159`, `pages/Friend.tsx:61`). Follow the tree above.
- `Button` accepts any `className`, so the type system does not stop a colour override.
