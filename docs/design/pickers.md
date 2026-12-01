# Pickers and form rows

Sources: [src/components/ui/picker.tsx](../../src/components/ui/picker.tsx),
[src/components/dialogs/pickers.tsx](../../src/components/dialogs/pickers.tsx),
[src/components/dialogs/FormRows.tsx](../../src/components/dialogs/FormRows.tsx).
Which control to pick in the first place: the tree at the top of [forms.md](forms.md).

## Picker

Use for picking one value from a list. It is a Radix select on desktop and a bottom sheet with
48px rows on phones. Never import `ui/select.tsx` directly (only `picker.tsx` does): a bare
select on a phone is a small popup under the thumb.

Children: `PickerItem`, `PickerGroup`, `PickerLabel`, `PickerSeparator`. Nothing else exists.
`PickerItem` props: `value`, `children`, `meta`, `icon`, `keywords`, `disabled`.

- Always set `aria-label` (or wrap in a `Field` with `htmlFor` and `id`). The phone sheet takes
  its title from `title`, then `aria-label`, then `placeholder`.
- Set the width on the picker: `className="w-32"` for a short setting beside a label, `w-full`
  in a form.
- `searchable` for lists over 12 options. `searchPlaceholder` names what is searched.
- `meta` is faint text at the row's right (a count, a symbol). `icon` is an avatar or tile.

```tsx
// Correct: src/pages/Charts.tsx:185
<Picker value={String(months)} onValueChange={(v) => setMonths(Number(v))} aria-label="Period" className="w-32">
  <PickerItem value="3">3 months</PickerItem>
  <PickerItem value="6">6 months</PickerItem>
  <PickerItem value="12">12 months</PickerItem>
  <PickerItem value="24">24 months</PickerItem>
</Picker>

// Incorrect: the desktop-only select, with no accessible name
<Select value={String(months)} onValueChange={…}><SelectTrigger /><SelectContent>…</SelectContent></Select>
```

### CurrencyPicker and CategoryPicker

`CurrencyPicker` variants: `default`, `compact`, `symbol`. Nothing else exists.

- `default`: symbol and code (`$ USD`), 120px wide. Use in a `Field`.
- `compact`: the code alone, 84px wide. Use beside an amount input (`dialogs/SettleUpDialog.tsx:243`).
- `symbol`: only the currency symbol, as the prefix of a large amount field.

`CategoryPicker` has no variants: `value` (a category slug) and `onValueChange`.

## FormCard, Row, RowButton, RowPicker

Use for a form laid out as grouped 48px rows (Add expense, a group's default split): each row
has an icon tile, a label, its value at the right and a chevron. A short form of two or three
text fields uses `Field` instead.

- `FormCard`: the rounded container. Prop `title` draws the uppercase caption.
- `RowPicker`: a row that opens a pick-one (sheet on phones, popover on desktop). Props: `icon`,
  `label`, `value`, `display`, `title`, `options`, `onValueChange`, `footer`, `closeOnSelect`, `strong`.
- `RowButton`: a row that runs an action. Props: `icon`, `label`, `value`, `chevron`, `strong`.
- `Row`: a row with custom content (an input, a note).

Never put a `Field` inside a `FormCard`, and never a `Row` outside one: the dividers are drawn
by the card's `[data-row]` selector.

`RowPicker` options are `{ value, label, description?, icon? }`. `strong` makes the shown value
`text-text font-medium`; pass it when the value is not the default, so a changed row stands out.
Always pass `aria-label` with the label and the current value: the row's visible text is two
separate spans.

```tsx
// Correct: src/components/dialogs/SplitEditor.tsx:67
<RowPicker
  icon={<Split />}
  label="Split"
  value={state.method}
  title="How to split"
  aria-label={`Split: ${SPLIT_LABELS[state.method]}`}
  options={options}
  strong
  onValueChange={(m) => onChange(switchMethod(state, m as SplitMethod, ids))}
/>

// Incorrect: a labelled Picker dropped into a FormCard; it has no icon tile, no chevron,
// and its own outline inside the card's outline
<FormCard><Field label="Split"><Picker value={state.method} …/></Field></FormCard>
```

## Currency in a labelled field

```tsx
// Correct: src/components/dialogs/ConvertCurrencyDialog.tsx:75
<Field label="Convert everything to" htmlFor="target">
  <CurrencyPicker id="target" value={target} onValueChange={setTarget} />
</Field>

// Incorrect: a hand-built currency list; it has no search and about 150 rows
<Picker value={target} onValueChange={setTarget}>{CURRENCIES.map((c) => <PickerItem …/>)}</Picker>
```
