# Feedback: toasts, errors, loading, empty states, banners, chips

Sources: [src/components/layout/AppToaster.tsx](../../src/components/layout/AppToaster.tsx),
[src/components/common/Misc.tsx](../../src/components/common/Misc.tsx) (`EmptyState`,
`RowSkeleton`, `ListRowSkeleton`, `Collapse`, `Field`), `src/components/ui/skeleton.tsx`,
[src/components/layout/OfflineBanner.tsx](../../src/components/layout/OfflineBanner.tsx).

## Which one?

```
What happened?
 ├── A save or other server call failed            → toast.error(errorMessage(e))
 ├── A field's value is wrong                      → <Field error=…> (forms.md); never a toast
 ├── The person deleted something restorable       → toast.success("Deleted", { action: Undo })
 ├── An action worked and the screen already shows it → nothing
 ├── An action worked and nothing on screen changed → toast.success("…") or toast("…")
 ├── Data is still loading                         → RowSkeleton (never a spinner for a page)
 ├── The page's query failed or is offline         → <Unavailable />
 ├── The list is empty                             → EmptyState
 ├── A state the whole page is in (deleted, offline) → a banner (below)
 └── A small label on a row (status, type)         → a tone-pair chip (below)
```

## Toast

Use for the result of an action that the screen does not already show. Import `toast` from
`"sonner"`. Never mount a second `<Toaster>`: `AppToaster` is mounted once and already sits
above the tab bar.

Kinds: `toast.error`, `toast.success`, `toast.warning`, `toast`. Nothing else is used.

- `toast.error` (45 call sites): every failed mutation. The text is always
  `errorMessage(e)` from `@/lib/format`, never a hand-written "Something went wrong".
- `toast.success` (8): a delete with Undo, or a background result ("Read the total. No line
  items found."). **Not** for a save whose result is visible: adding an expense shows the row.
- `toast` (3): neutral information ("You’re already friends").
- `toast.warning` (1): data at risk. Do not add another without asking.
- Durations: the default, except 6000ms with an Undo action and 8000ms for sync failures.
- Text is a sentence fragment with no trailing period unless it is two sentences.

```tsx
// Correct: src/components/common/ExpenseList.tsx:60
toast.success("Deleted", { duration: 6000, action: { label: "Undo", onClick: () => restore({ id: item._id }).catch((err) => toast.error(errorMessage(err))) } });

// Incorrect: a confirm dialog and a success toast for something that has Undo,
// and an error that hides the server's reason
if (await confirm({ title: "Delete expense?" })) { await remove(); toast.success("Expense deleted successfully!"); }
…catch { toast.error("Something went wrong"); }
```

## Loading: RowSkeleton, ListRowSkeleton, Skeleton

Use `RowSkeleton` while a page or list waits for its first data. Use `ListRowSkeleton` for a
short list of groups or friends inside a card. Use a raw `Skeleton` only to match a shape
neither covers. A spinner (`Loader2 className="animate-spin"`) is only for a button that is busy.

- `RowSkeleton` props: `count` (default 4). It draws its own card; never wrap it in one. Its rows
  are 60px, the height of an expense row, so the list that replaces it doesn't jump.
- `ListRowSkeleton` props: `count` (default 3). It goes inside a `Section`.
- `Skeleton` takes a size and a radius by class: `<Skeleton className="h-3 w-24" />`. Its radius
  matches what it stands for (`rounded-xl` for a 40px tile).

```tsx
// Correct: src/pages/Account.tsx:175
if (!me) return <RowSkeleton />;

// Incorrect: a centred spinner, which makes the layout jump when the rows land
if (!me) return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>;
```

A page whose main query can fail returns `failed ? <Unavailable /> : <RowSkeleton />`
(`pages/Group.tsx:110`). `Unavailable` (`pages/NotFound.tsx:31`) says "You’re offline" when that
is the reason.

## EmptyState

Use when a list or page has nothing to show. It draws its own card; never put it inside a
`Section` or a `card`.

Props: `icon`, `title`, `description`, `action`, `className`. Nothing else exists.

- `title` says what is missing ("No expenses yet"), `description` says what to do, in one sentence.
- `action` is one `Button` with no variant, or a primary and an `outline` button in a
  `flex gap-2`. Never more than two.
- A filtered list that is empty gets a different title ("No matches") and no action.

```tsx
// Correct: src/pages/Group.tsx:326
<EmptyState icon={Sigma} title="Nothing in this period" description="Totals cover expenses and payments dated in the period you pick." />

// Incorrect: hand-built, with muted text on the page and no card
<p className="py-10 text-center text-gray-400">No data</p>
```

## Banners

Use for a state the whole page is in. Two shapes exist; nothing else does.

| State | Classes | Source |
| --- | --- | --- |
| This thing was deleted | `bg-negative-soft text-negative mb-4 flex items-center justify-between rounded-md px-3 py-2 text-sm`, with an `outline` `sm` Restore button | `pages/Group.tsx:132` |
| Offline, or changes syncing | `OfflineBanner` | mounted once in `AppShell`; never add another |

A banner that can appear after the page has loaded is wrapped in `<Collapse open=…>` (motion.md).

## Status chips and tone pairs

`ui/badge.tsx` has 0 call sites. Do not use `Badge`: its `destructive` variant uses `text-white`
and has no soft tones. A chip is a `<span>` with one of these pairs. Nothing else exists.

| Meaning | Classes |
| --- | --- |
| Added, done | `bg-positive-soft text-positive` |
| Deleted, failed | `bg-negative-soft text-negative` |
| Changed, needs attention | `bg-warning-soft text-warning-ink` |
| Payment (filled) | `bg-brand text-on-brand` |
| Group, friend, selected | `bg-brand-soft text-brand-ink` |
| Neutral | `bg-surface-3 text-text-muted` |
| Settled (no balance) | `bg-surface-2 text-text-faint` |

- Shape: `rounded-full px-2 py-0.5 text-label font-medium` (`common/Money.tsx:93`).
- A balance is never a hand-built chip: use `BalanceChip` (lists.md).
- Never pair a soft fill with another tone's text, and never put `text-warning` on
  `bg-warning-soft`: it is under 4.5:1. `text-warning-ink` exists for that.

```tsx
// Correct: src/components/layout/OfflineBanner.tsx:41
offline ? "bg-warning-soft text-warning-ink" : "bg-brand-soft text-brand-ink",

// Incorrect: Tailwind palette colours, with no dark value
"bg-yellow-100 text-yellow-800"
```

## Field errors

An error tied to one control is the `error` prop of `Field`. An error for the whole form sits
above the footer as `<p role="alert" className="text-danger text-sm">{error}</p>`
(`dialogs/ConvertCurrencyDialog.tsx:83`). Never a toast for validation: the toast leaves, the
mistake stays.
