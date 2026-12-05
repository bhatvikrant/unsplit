# Forms

Sources: `src/components/ui/{input,textarea,checkbox,switch,radio-group}.tsx` and
[src/components/common/Misc.tsx](../../src/components/common/Misc.tsx) (`Field`).
Pickers and grouped form rows are in [pickers.md](pickers.md).

## Which control?

```
What is the person doing?
 ├── Typing one line                         → Field + Input
 ├── Typing several lines                    → Field + Textarea
 ├── Entering a date or a time               → Field + Input type="date" / type="time"
 ├── Turning one thing on or off, applied at
 │   once or saved with the form             → Switch size="touch", inside a <label> row
 ├── Ticking items in a list                 → Checkbox, inside a <label>
 ├── Picking a currency                      → CurrencyPicker   (pickers.md)
 ├── Picking an expense category             → CategoryPicker   (pickers.md)
 ├── Picking one, as a row in a FormCard     → RowPicker        (pickers.md)
 ├── Picking one of up to 4, where the choice
 │   is the main content of the form         → RadioGroup drawn as cards
 ├── Picking one from more than 12 options   → Picker searchable (pickers.md)
 └── Picking one (default)                   → Picker           (pickers.md)
```

12 is one phone sheet of 48px rows. Past it the person scrolls blind, so the list gets a
search field.

## Field

Use to label any control. Never write a `<label>` plus hint plus error by hand, and never use
`ui/label.tsx` in a form (its one app call site is the confirm dialog).

Props: `label`, `htmlFor`, `hint`, `info`, `error`, `className`. Nothing else exists.

- `htmlFor` must equal the control's `id`. Without it `Field` renders a `<div>`, which is only
  right over a group of buttons.
- `hint` is one sentence under the control, `text-text-faint`. It is hidden while `error` shows.
- `error` is a string or `null`. It renders with `role="alert"` so it is announced.
- `info` puts an `InfoHint` (i) beside the label for a longer explanation (overlays.md).

```tsx
// Correct: src/components/dialogs/FriendForm.tsx:52
<Field label="Email" htmlFor={`${idPrefix}email`} hint="Optional. If they already use UnSplit, this links to their account; if not, they get an invite." error={error}>
  <Input id={`${idPrefix}email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
</Field>

// Incorrect: hand-built label and error, no id link, no alert role, a raw colour
<label className="text-sm">Email</label>
<Input type="email" value={email} onChange={…} />
{error && <p className="text-red-500 text-xs">{error}</p>}
```

## Input and Textarea

Use `Input` for one line and `Textarea` for free text that can wrap. `Textarea` grows with its
content (`field-sizing-content`); set `rows` for its starting height, never a fixed `h-*`.

No variants and no sizes. `Input` is 36px tall with a mouse (`h-9`) and 44px on a touch screen
(`coarse:min-h-11`), full width, with a 1px `shadow-ring` edge. Width is set by the parent or a
`w-*` class.

- Never pass a height: the touch size is built in. 18 of 23 call sites leave it alone; the 5
  that pass `h-11`, `max-sm:h-11` or `h-8` are not a pattern.
- A date is `Input type="date"` (`src/components/dialogs/SettleUpDialog.tsx:248`). There is no
  date or time picker component; never add one.

- Never pass a text size below 16px on touch (typography.md).
- Amounts: `inputMode="decimal"` and `className="tnum"`. Right-align with `text-right` when the
  field sits in a column of amounts.
- A control with no visible label has `aria-label`.
- Never restyle focus or the invalid state. Set `aria-invalid` and the outline turns `danger`.
- Placeholders are examples or "Optional", never the label.

```tsx
// Correct: src/components/dialogs/SplitEditor.tsx:204
<Input inputMode="decimal" className="tnum" value={state.tax} onChange={(e) => set({ tax: e.target.value })} placeholder="0" />

// Incorrect: a number field that zooms iOS, shows a spinner, and has ragged digits
<Input type="number" className="text-sm" value={state.tax} onChange={…} />
```

## Switch

Use for every on/off value: a setting that applies at once (`src/pages/Group.tsx:593`) and a
field saved with its form (`src/components/dialogs/GroupForm.tsx:129`). A Save button does not
turn a switch into a `Checkbox`; `Checkbox` is for ticking items in a list.

Sizes: `sm`, `default`, `touch`. Nothing else exists. **Always pass `size="touch"`**: all 6 call
sites do. It is the only size that grows to iOS proportions (51×31px) on a touch screen.

The switch sits at the right of a `<label>` row, so the whole row toggles it:

```tsx
// Correct: src/pages/Group.tsx:588
<label className="flex items-center justify-between gap-3 p-4 text-sm">
  <span>
    <span className="font-medium">Simplify debts</span>
    <span className="text-text-muted block text-xs">Reshuffles who pays whom so fewer payments settle everyone. …</span>
  </span>
  <Switch size="touch" checked={group.simplifyDebts} onCheckedChange={(v) => save({ simplifyDebts: v })} disabled={saving} />
</label>

// Incorrect: default size (18px tall on a phone), outside a label, so only the thumb is tappable
<div className="flex justify-between"><span>Simplify debts</span><Switch checked={…} /></div>
```

A switch with no visible label text has `aria-label` (`pages/Account.tsx:458`).

## Checkbox

Use for ticking items in a list (people in a split, friends to add). An on/off value with its
own row is a `Switch`. The one other use is a one-line option tucked into another control's
footer (`src/components/dialogs/AddExpenseDialog.tsx:646`); never give a checkbox a row of its
own. No variants.
Always inside a `<label>` that is 44px tall on touch: `coarse:min-h-11`, or `min-h-11` in a sheet.

```tsx
// Correct: src/components/dialogs/GroupForm.tsx:98
<label key={f.user._id} className="hover:bg-surface flex cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-sm coarse:min-h-11">
  <Checkbox checked={Boolean(picked[f.user._id])} onCheckedChange={(v) => setPicked((p) => ({ ...p, [f.user._id]: Boolean(v) }))} />

// Incorrect: a native checkbox, and the label text not part of the hit area
<input type="checkbox" checked={…} /> <span>{f.user.name}</span>
```

`onCheckedChange` gives `boolean | "indeterminate"`; wrap it in `Boolean(v)`.

## RadioGroup

Use only for a pick-one drawn as a row of cards (the group type). A plain pick-one is a
`Picker`. No variants. The `RadioGroupItem` is stretched invisibly over its card
(`absolute inset-0 size-full opacity-0`), so focus lands on the whole card. Copy the block at
`src/components/dialogs/GroupForm.tsx:83` whole; never show the stock radio dot.

## Submitting

- A dialog's fields are not a `<form>` when they can be embedded in another one. They take
  `onKeyDown={submitOnEnter(() => void form.submit())}` (`dialogs/GroupForm.tsx:64`).
- Inside a real `<form onSubmit>`, the submit is `<Button type="submit">`.
- Disable the submit while busy or invalid; never hide it.
