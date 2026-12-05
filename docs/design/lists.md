# Money, people and lists

Sources: `src/components/common/{Money,Avatars,ExpenseList,SwipeToDelete,Misc}.tsx`.

## Showing an amount

```
What is the amount?
 ├── A balance with a person or group, in a row or a menu   → BalanceChip
 ├── A balance spelled out ("you owe Sam $12")              → BalanceSummary
 ├── One amount in one currency                             → Money
 └── A total that changes in place when the person acts     → RollingNumber (motion.md)
```

Never format money by hand (`"$" + (n / 100).toFixed(2)`): amounts are integers in minor units,
currencies have 0, 2 or 3 decimals, and the person's locale sets the separators. `Money` does
all three and adds tabular digits.

## Money

Use for a single amount. Props: `minor` (integer minor units), `currency`, `tone`,
`signDisplay`, `abs`, `className`.

`tone`: `neutral`, `auto`, `positive`, `negative`, `muted`. Nothing else exists.

- `neutral` (the default): inherits the text colour. Use for a plain price or total.
- `auto`: owed colour above zero, owe colour below, muted at zero. Use for a net balance.
- `positive` / `negative`: force the owed or the owe colour. Use with `abs` when words beside
  the amount already give the direction ("you lent").
- `muted`: `text-text-muted`.

`positive` and `negative` here are the owed and owe colours, so they follow the Style page's
colour-set swap. Size and weight come from `className`.

```tsx
// Correct: src/components/common/ExpenseList.tsx:131
<Money minor={net} currency={item.currency} abs tone={net > 0 ? "positive" : "negative"} className="text-[14.5px] font-semibold tracking-[-0.01em]" />

// Incorrect: hand-formatted, hand-coloured, no tabular digits, wrong for JPY and for colour set B
<span className={net > 0 ? "text-green-600" : "text-red-600"}>${(net / 100).toFixed(2)}</span>
```

Colour alone never carries the direction. Next to a coloured amount there is always a word
("you lent", "you owe") or a sign (`signDisplay="always"`).

## BalanceChip and BalanceSummary

Both take `balances`: a record of currency code to signed minor units, positive meaning owed to
you. Both handle several currencies and the all-zero case themselves ("settled").

`BalanceChip` props: `balances`, `plain`, `className`.

- Without `plain`: a signed amount in a soft pill. Use on a group's row (sidebar, dashboard,
  command palette).
- `plain`: the signed amount with no pill. Use on a person's row (friends, group members).

`BalanceSummary` props: `balances`, `subjectName`, `compact`, `className`.

- Default: words and amount ("you are owed $42.00"). Use in a page subtitle.
- `subjectName`: a first name, for "Sam owes you".
- `compact`: no words, a signed amount. Use at the right of a member row with `className="text-xs"`.

```tsx
// Correct: src/pages/Group.tsx:201
<BalanceChip balances={nets} plain />

// Incorrect: one currency assumed, zero not handled
<Money minor={nets.USD} currency="USD" tone="auto" />
```

## UserAvatar and GroupAvatar

Use `UserAvatar` for a person and `GroupAvatar` for a group. Never use `ui/avatar.tsx`
directly, and never an initials circle: people with no photo get a generated face seeded by
their id, so two "Sam"s differ. On the Profile page a person can also pick a drawn face
(`dialogs/AvatarPickerDialog.tsx`); it is stored like an uploaded photo, so nothing here changes.

Sizes: `xs` (24px), `sm` (32px), `md` (40px), `lg` (48px), `xl` (80px). Nothing else exists.
The default is `md`.

```
Where is the avatar?
 ├── Inline with text, in a picker row, a menu, the sidebar, a comment → size="xs"
 ├── Leading a list row                                               → size="sm"
 ├── In a PageHeader (`leading`) or a profile row                     → size="lg"
 ├── The editable photo on a profile or group settings page           → size="xl"
 └── Default (a row with two lines of text)                           → size="md"
```

```tsx
// Correct: src/pages/Group.tsx:493
<UserAvatar user={m} size="sm" />

// Incorrect: initials on a palette colour
<div className="size-8 rounded-full bg-blue-500 text-white">{m.name[0]}</div>
```

## CategoryIcon

Use for an expense's category tile. Props: `slug`, `size`, `className`. Sizes: `sm` (28px),
`md` (40px), `lg` (48px). Nothing else exists. The default is `md`. `sm` inside pickers and
chart legends, `md` leading an expense row, `lg` on the expense detail page. Pass
`slug="payment"` for a payment. Never pick the lucide icon or the hue yourself.

## A list of rows

A list is a `<ul>` inside a `Section` or a `card`. Two row shapes exist.

| Row | Container | Row classes |
| --- | --- | --- |
| Static (members, settings) | `<ul className="divide-y">` | `flex items-center gap-3 px-4 py-2.5` |
| Whole row is a link | `<ul className="p-1">`, no dividers | `hover:bg-surface-2 active:bg-surface-2 flex min-h-11 items-center gap-3 rounded-[10px] px-3 py-2 outline-none transition-colors duration-100 focus-visible:ring-[3px] focus-visible:ring-ring` |

Order inside a row: avatar or icon tile, then a `min-w-0 flex-1` block (name in
`truncate text-sm font-medium`, optional second line in `text-text-faint truncate text-xs`),
then the amount or control, then a `ChevronRight className="text-text-faint size-4 shrink-0"`
if the row navigates.

```tsx
// Correct: src/pages/Group.tsx:492
<li key={m._id} className="flex items-center gap-3 px-4 py-2.5">
  <UserAvatar user={m} size="sm" />
  <div className="min-w-0 flex-1">
    <div className="truncate text-sm font-medium">

// Incorrect: a table, a border per row, and a name that cannot truncate
<tr className="border border-gray-200"><td>{m.name}</td></tr>
```

## ExpenseList

Use for any list of expenses and payments. It groups by month, shows `RowSkeleton` while
`items` is `undefined`, renders `empty` when the array is empty, pages with `LoadMore`, and
gives each row swipe-to-delete with an Undo toast. Never map expenses into rows yourself.

Props: `items`, `empty`, `hasMore`, `onLoadMore`, `loadingMore`, `showGroup`. `empty` is
required and is an `EmptyState` (feedback.md). `showGroup` adds the group's name to each row;
pass it everywhere except on a group's own page.

## SwipeToDelete

Use to give a row in a custom list a swipe-left Delete on touch. `ExpenseList` already has
it. Get `open` and `onOpenChange` from `useSwipedRow()` so only one row is open at a time,
and call `swipe.close()` after the delete or its confirm. The call site to copy is
`src/pages/ExpenseDetail.tsx:258`. A swipe is never the only way to delete: the row also has a
visible control for mouse and keyboard.
