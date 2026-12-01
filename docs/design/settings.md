# Settings rows

Source: `src/pages/Group.tsx:630` (rows in a `Section`), `src/pages/Account.tsx:60`
(`MenuSection`, `LinkRow`, `StaticRow`). Controls are in [forms.md](forms.md) and
[pickers.md](pickers.md); `Section` is in [layout.md](layout.md).

```
Is the page a menu of destinations with icons (the Account page)?
 ├── Yes → the Account menu rows, below
 └── No  → a settings row inside a Section
```

## A settings row inside a Section

Label and hint at the left, one control at the right. The control is a `Switch size="touch"`,
a `Picker className="w-32 shrink-0"`, or a `Button size="sm"`.

```tsx
// Correct: src/pages/Group.tsx:631
<div className="flex items-center justify-between gap-3 p-4 text-sm">
  <span>
    <span className="font-medium">Delete this group</span>
    <span className="text-text-muted block text-xs">Its expenses stop counting toward balances. Anyone in it can restore it from Deleted items.</span>
  </span>
  <Button
    variant="destructive"
    size="sm"

// Incorrect: label above, control below, full width; it doubles the row's height
<div className="p-4"><p>Delete this group</p><Button className="w-full mt-2" variant="destructive">Delete</Button></div>
```

- A row holds one control. Two controls means two rows.
- A setting applies the moment it changes; there is no Save button on a settings page. A
  failed save is `toast.error(errorMessage(e))` (`src/pages/Account.tsx:601`).
- A control that does not apply right now is not rendered, never shown disabled
  (`src/pages/Account.tsx:455` drops True black while the theme is Light).
- A destructive row goes in its own `Section title="Danger zone"`, last on the page, with a
  `Button variant="destructive" size="sm"` that asks through `useConfirm()` (overlays.md).

## Account menu rows

`src/pages/Account.tsx` has its own row kit: `MenuSection` (an uppercase heading over a `card`
of rows), `LinkRow` (opens another page, with a chevron) and `StaticRow` (a control at the
right). Rows are 56px (`min-h-14`) with an optional 32px icon tile.

`StaticRow` props: `icon`, `label`, `hint`, `value`, `tone`, `right`. `tone` is `"danger"` or
absent. Nothing else exists.

None of the three is exported. They are used only inside `Account.tsx`. A new page under
Account adds its rows in that file. A second file that needs them exports them from
`Account.tsx` and imports them; never paste a copy.

```tsx
// Correct: src/pages/Account.tsx:456
<StaticRow label="True black" hint="A pure black page in dark mode" right={<Switch size="touch" aria-label="True black" checked={s.trueBlack} onCheckedChange={(v) => save({ trueBlack: v })} />} />

// Incorrect: a second row component with the same look, written in the new page
function SettingRow({ label, children }) { return <div className="flex min-h-14 items-center px-4">…</div>; }
```
