# Popovers, drawers, menus, hints and the side sheet

Sources: `src/components/ui/{popover,drawer,dropdown-menu,tooltip,sheet}.tsx` and `InfoHint` in
[src/components/common/Misc.tsx](../../src/components/common/Misc.tsx).
Which overlay to pick in the first place: the tree at the top of [overlays.md](overlays.md).

## Popover and Drawer

Use `Popover` for small non-modal content anchored to its trigger. On phones the same content
goes in a `Drawer` (a vaul bottom sheet), because an anchored popup ends up under the thumb or
off the screen. Branch on `usePhone()` from `@/lib/media` and render one body in both.

`PopoverContent` is `w-72 p-4` by default; set `align` and override the width or padding with
a class. `DrawerContent` needs a `DrawerTitle` and a `DrawerDescription` (use `sr-only` when
the description adds nothing visible).

```tsx
// Correct: src/pages/ActivityPage.tsx:492, one body, two containers
if (phone) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerTrigger asChild>{chip}</DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Show activity from</DrawerTitle>
        </DrawerHeader>
        <DrawerDescription className="sr-only">Pick a period, or a custom date range.</DrawerDescription>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{body}</div>
      </DrawerContent>
    </Drawer>
  );
}
return (
  <Popover open={open} onOpenChange={onOpenChange}>
    <PopoverTrigger asChild>{chip}</PopoverTrigger>
    <PopoverContent align="start" className="w-64 p-2">
      {body}
    </PopoverContent>
  </Popover>
);

// Incorrect: the popover alone; on a 375px screen it opens under the thumb
return <Popover><PopoverTrigger asChild>{chip}</PopoverTrigger><PopoverContent>{body}</PopoverContent></Popover>;
```

Never use `Drawer` from `sm` up, and never open a `Drawer` for a pick-one list: `PickerSheet`
already does that with ticks, search and focus return.

## DropdownMenu

Use for a list of actions or destinations behind one trigger. A list of values is a `Picker`.
1 call site: the user menu.

`DropdownMenuItem` variants: `default`, `destructive`. Nothing else exists. An item's icon is a
bare lucide child, sized and coloured by the item. Items are 44px on touch.

```tsx
// Correct: src/components/layout/UserMenu.tsx:76
<DropdownMenuItem onClick={() => go("/account")}>
  <Settings /> Account settings
</DropdownMenuItem>

// Incorrect: a hand-sized, hand-coloured icon
<DropdownMenuItem><Settings className="mr-2 h-4 w-4 text-gray-500" /> Account settings</DropdownMenuItem>
```

## InfoHint (tooltip)

Use to explain a setting in one paragraph. It is a tooltip on hover and a popover on tap, so it
works on touch. Never use `Tooltip` directly (0 direct call sites), and never put anything the
person needs in order to act inside a tooltip: touch has no hover.

Props: `text`, `label`, `className`. Nothing else exists.

```tsx
// Correct: src/pages/Friend.tsx:117
<InfoHint text="Emails them what they owe you across every group and shared expense, with a link to settle up." />

// Incorrect: hover-only, so a phone never sees it
<Tooltip><TooltipTrigger><Info /></TooltipTrigger><TooltipContent>Emails them what they owe you…</TooltipContent></Tooltip>
```

## Sheet (side panel)

`side`: `top`, `right`, `bottom`, `left`. The app uses it once, `side="left"`, for the phone
navigation drawer (`layout/TopBar.tsx:31`). Do not add a second. A panel of content on desktop
is a column of `Section` cards (layout.md), not a side sheet.
