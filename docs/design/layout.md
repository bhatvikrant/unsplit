# Layout: the shell, pages, sections, tabs

Sources: [src/components/layout/AppShell.tsx](../../src/components/layout/AppShell.tsx),
`Sidebar.tsx`, `TopBar.tsx`, and `PageHeader`, `PageNav`, `Section` in
[src/components/common/Misc.tsx](../../src/components/common/Misc.tsx).

## The shell (already built; do not rebuild any of it)

| Part | Below `lg` (64rem) | From `lg` |
| --- | --- | --- |
| Navigation | Bottom tab bar, 5 cells, the round add button in the middle | 248px sidebar |
| Top bar | 56px, sticky: menu, logo, search | 56px, sticky: search, Settle up, Add expense |
| Content | `px-4`, bottom padding clears the tab bar | `px-8`, centred, `max-w-[1040px]` |

A page renders inside `<main id="main">` and gets the padding, the max width, the offline
banner and the page fade for free. A page never sets its own horizontal padding, never
renders a top bar, and never adds a fixed element at the bottom without `safe-bottom` and an
offset of `var(--tabbar-h)`.

Breakpoints that mean something:

- `sm` (40rem): overlays switch from bottom sheets to dialogs and popovers. In code:
  `usePhone()` from `@/lib/media`.
- `lg` (64rem): the sidebar replaces the tab bar. In code: `useDesktop()`.
- Touch versus mouse is `coarse:` and `pointer-fine:`, never a width (surfaces.md).

Z-index: `z-10` sticky parts inside a surface, `z-20` the top bar, `z-30` the tab bar, `z-50`
every overlay. Nothing else exists. Never write `z-[999]`.

## A page

```tsx
<div className="max-w-2xl">          {/* or max-w-3xl, or nothing */}
  <PageHeader title="…" />
  …Section cards, lists…
</div>
```

Width of the page's root:

```
What is the page?
 ├── Settings, a form, a detail view, a feed      → max-w-2xl
 ├── A single list or chart column                → max-w-3xl
 └── A list with a side column (group, friend), the dashboard → no max width;
      grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]
```

Never centre the page root (`mx-auto`): pages are left-aligned inside the 1040px column.

## PageHeader

Use once at the top of every page. Never write an `<h1>` by hand: `PageHeader` also sets the
browser tab's title and the phone and desktop title sizes.

Props: `title`, `tabTitle`, `subtitle`, `leading`, `actions`, `back`, `className`. Nothing else exists.

- `back={{ to, label }}` on every page reached by tapping into something (a group, a profile).
  `label` is the name of the page it returns to, not "Back".
- `leading` is an avatar at `size="lg"`.
- `actions` holds at most two buttons: the primary first, then a `secondary` (buttons.md).
- `tabTitle` only when `title` is not a plain string or is a greeting.
- A detail page with no title of its own uses `PageNav` alone (`pages/ExpenseDetail.tsx:82`).

```tsx
// Correct: src/pages/Group.tsx:417
<PageHeader back={{ to: "/dashboard", label: "Home" }} leading={<GroupAvatar group={group} size="lg" />} title={group.name} subtitle="Settings" />

// Incorrect: a hand-built title; the tab title is not set and the phone size is wrong
<h1 className="text-3xl font-bold mb-6">{group.name}</h1>
```

## Section

Use for every block of content on a page. `title` is optional: 23 call sites pass one and 5
leave it out (`src/pages/Account.tsx:331`). The bare `card` utility (surfaces.md) is for a
box that is not a page block, such as a list inside a custom wrapper. Never use `ui/card.tsx`
(`Card`, `CardHeader`, …): 0 call sites.

Props: `title`, `actions`, `className`, `children`. Nothing else exists.

- `title` is one to three words in sentence case: "Balances", "Invite link", "Danger zone".
- `actions` is a count in `text-text-faint text-xs`, or one `ghost` `icon-sm` button. Never a
  filled button.
- `Section` has no inner padding. Content brings its own: `p-4` for free content,
  `<ul className="divide-y">` for rows, `space-y-4 p-4` for fields.
- Sections in a column are spaced by the parent: `space-y-4` (aside), `space-y-5` or
  `space-y-6` (main column).

```tsx
// Correct: src/pages/Group.tsx:641
<Section title="Danger zone">
  <div className="flex items-center justify-between gap-3 p-4 text-sm">

// Incorrect: the shadcn card, with a border and its own title styles
<Card><CardHeader><CardTitle>Danger zone</CardTitle></CardHeader><CardContent>…</CardContent></Card>
```

Rows of settings inside a `Section` are in [settings.md](settings.md).

## Tabs

Use `Tabs` to switch what one block shows without changing the URL (the chart's Group / My
share). Sections of a page that have their own URL are links, like `GroupNav`
(`pages/Group.tsx:46`); do not rebuild that with `Tabs`.

`TabsList` variants: `default`, `line`. Nothing else exists. `default` is the segmented control
on a `bg-surface-2` track and is the only one used. `line` has 0 call sites; do not use it.

```tsx
// Correct: src/pages/Charts.tsx:177
<Tabs value={mode} onValueChange={(v) => setMode(v as "mine" | "group")}>
  {/* As tall as the period picker beside it on phones (44px), a full-size touch target. */}
  <TabsList className="h-11! sm:h-9!">
    <TabsTrigger value="group" className="px-3">Group</TabsTrigger>
    <TabsTrigger value="mine" className="px-3">My share</TabsTrigger>
  </TabsList>
</Tabs>

// Incorrect: a 36px control on a phone, and a variant with no call site
<TabsList variant="line"><TabsTrigger value="group">Group</TabsTrigger>…</TabsList>
```

`TabsList` is 36px by default and has no touch size of its own: always pass
`className="h-11! sm:h-9!"`. Two to four triggers; five or more is a `Picker`.

## Tables and scroll areas

`ui/table.tsx` and `ui/scroll-area.tsx` have 0 call sites. Rows of data are a
`<ul className="divide-y">` in a `Section` (lists.md), because a table does not fit a 375px
screen. A scrolling region is `overflow-y-auto overscroll-contain` on a `min-h-0 flex-1` child.
