# Overlays: dialogs, sheets and confirmations

Sources: `src/components/ui/{responsive-dialog,dialog,alert-dialog}.tsx`,
[src/components/common/ConfirmDialog.tsx](../../src/components/common/ConfirmDialog.tsx),
[src/components/dialogs/DialogProvider.tsx](../../src/components/dialogs/DialogProvider.tsx).
Popovers, drawers, menus, hints and the side sheet are in [popovers.md](popovers.md).

The rule under all of it: below Tailwind's `sm` (40rem) anything that opens is a bottom sheet;
from `sm` up it is a centred dialog or an anchored popover. The shared components make that
switch. A component that does not (`ui/dialog`, `ui/select`, a bare `Popover`) is wrong on a phone.

## Which overlay?

```
Does it ask "are you sure?" before a delete or anything final?
 ├── Yes → await confirm({ … }) from useConfirm()
 └── No
      ├── Add expense, settle up, create group, add friend, convert currency?
      │    └── Yes → useDialogs().addExpense() etc. Never mount those dialogs yourself.
      ├── A form or content that blocks the page?
      │    └── Yes → Dialog from "@/components/ui/responsive-dialog"
      ├── A list of actions on one trigger?
      │    └── Yes → DropdownMenu (popovers.md)
      ├── A pick-one list?
      │    └── Yes → Picker or RowPicker (pickers.md)
      ├── A one-paragraph explanation of a setting?
      │    └── Yes → InfoHint, or the `info` prop of Field (popovers.md)
      ├── Small anchored content (a filter, a date range)?
      │    └── Yes → Popover from sm up, Drawer below (popovers.md)
      └── Search across the app → the command palette exists (⌘K); do not add another
```

## useConfirm

Use before every delete, sign-out, removal or other action that cannot be undone by the next
tap. An action with an Undo toast (deleting an expense) needs no confirm. Never use
`window.confirm`, and never import `ui/alert-dialog` (only `ConfirmDialog.tsx` does).

Options: `title`, `description`, `action`, `cancel`, `destructive`, `typed`. Nothing else exists.

- `destructive` defaults to `true`: the confirming button is red and reads "Delete". Pass
  `destructive: false` and an `action` label when the action is final but not a deletion.
- `title` is the question, ending in `?`. `action` repeats its verb: "Delete group", "Sign out".
- `typed` makes the person type a word before the button enables. Only for deleting an account.
- It stays a centred alert on phones on purpose: it cannot be swiped away mid-question.

```tsx
// Correct: src/pages/ExpenseDetail.tsx:280
if (await confirm({ title: "Delete this comment?", action: "Delete" })) removeComment({ commentId: c._id }).catch((err) => toast.error(errorMessage(err)));

// Incorrect: the browser's dialog, which ignores the theme and blocks the thread
if (window.confirm("Are you sure?")) removeComment({ commentId: c._id });
```

## useDialogs

`addExpense(opts?)`, `settleUp(opts?)`, `createGroup()`, `addFriend()`, `convertCurrency(opts)`.
Nothing else exists. Use these from any button that starts one of the five flows; the dialog
code is lazy-loaded and mounted once by `DialogProvider`. A new app-wide flow is added to
`DialogProvider`, not mounted inside a page.

```tsx
// Correct: src/pages/Group.tsx:156
<Button onClick={() => dialogs.addExpense({ groupId })}>

// Incorrect: a second copy of the dialog, in the page's chunk, with its own open state
{open ? <AddExpenseDialog options={{ groupId }} onClose={() => setOpen(false)} /> : null}
```

## Dialog (responsive)

Use for a modal form or modal content. Import every part from
`@/components/ui/responsive-dialog`, never from `@/components/ui/dialog`: the names are the
same, and the responsive one becomes a bottom sheet with a top bar on phones.

Parts: `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`,
`DialogFooter`, `DialogClose`, `DialogTrigger`, `SheetAction`. `DialogContent` props beyond the
stock ones: `size`, `action`, `cancelLabel`, `sheetClassName`, `showCloseButton`.

`size`: `fit`, `full`. Nothing else exists.

- `fit` (the default): the sheet is as tall as its content. Use for content with no text input.
- `full`: the sheet takes 94% of the screen. Use for every form, so the sheet does not resize
  when the keyboard opens.

Rules:

- `action={<SheetAction …>}` whenever there is a primary action. On phones it sits at the top
  right of the sheet, reachable with the keyboard up, and `DialogFooter` then renders nothing.
  Its label is one word ("Add", "Create", "Record"); the desktop button keeps the full label.
- Every dialog has a `DialogTitle` and a `DialogDescription`.
- `className` on `DialogContent` styles the desktop dialog only. Set the width there:
  `sm:max-w-sm` for one or two fields, `sm:max-w-md` for a longer form. `sm:max-w-lg` is Add
  expense only and `sm:max-w-xl` the command palette only.
- A form taller than a short window adds `max-h-[90dvh] overflow-y-auto` to that `className`.
- `sheetClassName` styles the phone sheet's scroll area.
- Mount it open and unmount to close: `<Dialog open onOpenChange={(o) => !o && onClose()}>`.
  The exit animation still plays.
- `cancelLabel="Close"` when there is nothing to cancel.

```tsx
// Correct: src/components/dialogs/AddFriendDialog.tsx:17
<Dialog open onOpenChange={(o) => !o && onClose()}>
  <DialogContent className="sm:max-w-sm" size="full" action={<SheetAction onClick={() => void form.submit()} disabled={!form.canSubmit}><BusyLabel busy={form.busy} idle="Add" pending="Adding…" /></SheetAction>}>
    <DialogHeader>
      <DialogTitle>Add a friend</DialogTitle>
      <DialogDescription>Share expenses with someone outside a group.</DialogDescription>
    </DialogHeader>

// Incorrect: the desktop-only dialog; on a phone it is a small centred box with the
// submit button under the keyboard
import { Dialog, DialogContent } from "@/components/ui/dialog";
<DialogContent className="max-w-lg"><h2 className="text-lg font-bold">Add a friend</h2>…</DialogContent>
```
