# UnSplit UI/UX and motion audit

Date: 29 November 2026. Method: every file under `src/` read against the aiforui review
checklist (`emil-ui-review`, `emil-animations`, `emil-ui-polish`, `emil-touch-and-accessibility`)
and the animations.dev builder's guide (`animate`), then the measurable claims checked in Chrome
against the dev build at 1024×768 and 375×812, light and dark, signed in as a test account.
Numbers marked *measured* come from the browser; everything else is from the code.

> **Status: all nineteen items are fixed and in production.** Items 1–13 landed in [#56](https://github.com/bhatvikrant/unsplit/pull/56) and 14–19 in [#57](https://github.com/bhatvikrant/unsplit/pull/57), both merged to `main` and deployed on 29 November 2026. Each heading below says which. The one deliberate leftover: the install nudge still shows on a first visit, sliding in rather than jumping the page.

**Verdict at audit time: Blocked on three accessibility-floor items (1–3).** Everything else was
"should fix" or a nit. All of it has since been fixed; the findings stay as written, as a record. The interface is otherwise unusually deliberate: 44px touch targets through the
`coarse:` variant, vaul sheets on the iOS curve anchored to the visible viewport, tabular
numerals on money, skeletons that match their rows, springs for the swipe and the group tab
indicator, reduced-motion branches in most Framer components, focus returned to triggers,
native date pickers, and dirty forms guarded against Esc and scrim taps.

## Blocking: accessibility floor

### 1. Faint text fails contrast everywhere it is used (fixed in #56)

`--text-faint` is `#9b968c` in light and `#6f6a61` in dark ([index.css:24](../src/index.css#L24),
[index.css:97](../src/index.css#L97)).

| Token on background | Light | Dark | Needed for 10–14px text |
| --- | --- | --- | --- |
| `--text-faint` on `--bg` (*measured*) | 2.70:1 | 3.49:1 | 4.5:1 |
| `--text-faint` on `--surface` (*measured*) | 2.94:1 | 3.24:1 | 4.5:1 |
| `--income` on `--bg` / `--surface` (*measured*) | 4.04 / 4.41 | 9.1 / 8.5 | 4.5:1 |
| `--expense` on `--bg` / `--surface` (*measured*) | 3.75 / 4.09 | 7.3 / 6.8 | 4.5:1 |
| white at 80% on `--hero-mid` (*measured*) | 3.53:1 | 5.3:1 | 4.5:1 |
| `#ffd9ce` "You owe" stat on `--hero-mid` (*measured*) | 2.70:1 | | 3:1 (large text) |

The faint token carries the smallest text in the app: the tab bar's inactive labels at 10.5px
([AppShell.tsx:21](../src/components/layout/AppShell.tsx#L21)), the month abbreviation at 10px
and the "You paid … · group" line at 12.5px in every expense row
([ExpenseList.tsx:96](../src/components/common/ExpenseList.tsx#L96),
[ExpenseList.tsx:107](../src/components/common/ExpenseList.tsx#L107)), "settled" chips, "not
involved", hints, placeholders and section counts. Green and terracotta money at 11.5–14.5px
(`BalanceChip`, "you lent"/"you borrowed") also sits under 4.5:1 in light mode, and the chip
puts them on the tinted `-soft` background, which is lower still.

Fix: darken the faint token to about `#74706a` (light) and `#8e897e` (dark), which clear 4.5:1
on both surfaces; add `--income-ink` / `--expense-ink` text tokens (as `--brand-ink` already
exists) and use them for money text while the current hues stay for fills and bars; in the hero
use full white for the labels and keep the stat values on the darker half of the gradient, or
darken `--hero-to` in light mode. Check the final values with the `emil-color` skill's
contrast routine.

### 2. The phone navigation drawer's close button is 16×16px (fixed in #56)

[sheet.tsx:77](../src/components/ui/sheet.tsx#L77) renders the X with no size class, so the hit
area is the icon itself (*measured* 16×16 in the drawer opened from
[TopBar.tsx:35](../src/components/layout/TopBar.tsx#L35)). It also uses `focus:` rather than
`focus-visible:`, so a mouse click leaves a ring. The dialog's close button already does this
right ([dialog.tsx:71](../src/components/ui/dialog.tsx#L71): `size-7 coarse:size-11`,
`focus-visible:`). Fix: reuse that class set on the sheet close.

### 3. Inputs drop to 14px above the `md` breakpoint, so iPad Safari zooms on focus (fixed in #56)

[input.tsx:11](../src/components/ui/input.tsx#L11) and
[textarea.tsx:9](../src/components/ui/textarea.tsx#L9) use `text-base md:text-sm`;
[CommandPalette.tsx:100](../src/components/layout/CommandPalette.tsx#L100) and
[AddExpenseDialog.tsx:527](../src/components/dialogs/AddExpenseDialog.tsx#L527) use `sm:text-sm`.
*Measured* 14px at 1024px wide. A width breakpoint is the wrong gate: an iPad is 768–1024px
wide, has a coarse pointer, and zooms the page on any input under 16px and does not zoom back.
Fix: `text-base pointer-fine:text-sm` (Tailwind v4 ships `pointer-fine:`; the project's own
`coarse:` variant is its inverse). Two primitives and two call sites.

## Should fix: motion

### 4. Menus and popovers open with a 300ms bounce from scale(0.6) and blur, then stagger their rows for another 400ms (fixed in #56)

[index.css:397–431](../src/index.css#L397) defines `.menu-grow` and `.menu-row`, applied by
[dropdown-menu.tsx:52](../src/components/ui/dropdown-menu.tsx#L52) and
[popover.tsx:31](../src/components/ui/popover.tsx#L31). Because the rule is unlayered it beats
the components' own layered `zoom-in-95 duration-150` utilities; *measured* on the open user
menu: `animation: menu-grow 300ms cubic-bezier(0.3, 1.3, 0.5, 1)`, rows at `menu-row 240ms`
delayed 40–160ms, so the last row lands at 400ms. This runs on every dropdown and popover: the
user menu, the Paid by / Split / Repeat rows, currency and category pickers, the activity date
filter and the info hints, all tens-of-times-a-day interactions. The guides say 150–250ms for
dropdowns, never enter below scale(0.95), no bounce by default, and one entrance per container
(never slide a panel in and then trickle its children). Fix: delete `.menu-grow` / `.menu-row`
and let the existing tw-animate classes run (150–180ms, zoom from 0.95, origin already set from
the trigger), or reduce the keyframe to scale(0.95) + opacity at 180ms on `--ease` with no row
delay. Keep `pop-in` for the avatar in the split list: a rare, small element earns its bounce.

### 5. Every navigation plays two entrances (fixed in #56)

[AppShell.tsx:148–157](../src/components/layout/AppShell.tsx#L148) fades and lifts the whole
page (180ms, 6px) on each section change, and
[useSettleIn.ts](../src/lib/useSettleIn.ts) (`.settle-row`, [index.css:436](../src/index.css#L436))
lifts every visible row for 340ms with up to 300ms of stagger on top. *Measured* at the moment
of navigating to Expenses: the outlet wrapper is at `opacity: 0; translateY(6px)` while the rows
carry `.settle-row` at 340ms. The list finishes settling roughly 640ms after a tab tap, on the
Dashboard, Expenses, Group and Friend pages, which are visited tens of times a day. Fix: keep
one. Suggested: keep the page fade, shorten it to about 150ms on the app's `--ease` curve
instead of Framer's weak `easeOut`, and play the row rise only when a list first receives data
(items going from `undefined` to a value), not on every route change, with rise plus stagger
capped near 300ms.

### 6. The command palette animates on a keyboard shortcut (fixed in #56)

⌘K / Ctrl+K opens [CommandPalette.tsx:191](../src/components/layout/CommandPalette.tsx#L191)
through the responsive dialog, which on desktop gets the dialog's 200ms zoom and fade
([dialog.tsx:62](../src/components/ui/dialog.tsx#L62); *measured* `enter 0.2s`). Keyboard-
initiated, 100+/day surfaces get no animation (Raycast is the reference). Fix: on desktop pass
`data-[state=open]:animate-none data-[state=closed]:animate-none`, or at most an 80ms opacity
fade. The phone sheet is tap-opened and can keep its slide.

### 7. Paired overlay and panel use different timing, and the three scrims differ (fixed in #56)

[sheet.tsx:38](../src/components/ui/sheet.tsx#L38): the overlay fades in 150ms `ease` (the
tw-animate default) while the panel slides 350ms in / 250ms out on the vaul curve (*measured*).
Paired elements must share duration and easing. [drawer.tsx:44](../src/components/ui/drawer.tsx#L44)
has no backdrop blur while the dialog and responsive-dialog overlays use `blur-[2px]`. Fix:
give the sheet overlay `duration-350 data-[state=closed]:duration-250` and the same cubic-bezier;
pick blur or no blur for every scrim.

### 8. Sheet close callbacks wait 500ms for a 250ms exit (fixed in #56)

[responsive-dialog.tsx:58](../src/components/ui/responsive-dialog.tsx#L58) holds `EXIT_MS = 500`,
but [index.css:349](../src/index.css#L349) sets vaul's close to 250ms (150ms under reduced
motion). Callers that navigate on close (new friend, new group) do so a quarter second after the
sheet has already gone. Fix: 250, or resolve on `animationend` of the drawer content.

### 9. `transition-all` on Tabs and Switch (fixed in #56)

[tabs.tsx:64](../src/components/ui/tabs.tsx#L64), [switch.tsx:19](../src/components/ui/switch.tsx#L19).
Name the properties: `transition-[color,background-color,box-shadow]`.

### 10. Reduced motion is a blanket 0.01ms override, and Framer has no global config (fixed in #56)

[index.css:292–298](../src/index.css#L292) collapses every transition and animation, including
hover colours and the dialog fade, instead of removing movement and keeping short opacity and
colour changes. On the Framer side each component branches on `useReducedMotion`, but
[Landing.tsx:29–50](../src/pages/Landing.tsx#L29) does not. Fix: wrap the app in
`<MotionConfig reducedMotion="user">` in [main.tsx](../src/main.tsx) (covers Landing in one
line) and, under the media query, swap the kit's keyframes (`menu-grow`, `row-in`, `pop-in`,
`bell-ring`, `bar-grow`) for opacity-only versions while leaving 150ms colour transitions alone.

### 11. Data bars overshoot, and one bar animates `width` (fixed in #56)

[index.css:450](../src/index.css#L450) `.bar-grow` runs 700ms on `cubic-bezier(0.2, 1.15, 0.4, 1)`,
so each share bar in the category table ([Charts.tsx:253](../src/pages/Charts.tsx#L253))
stretches past its true length and shrinks back; a value readout should not overshoot. The
group balance bars ([Group.tsx:187](../src/pages/Group.tsx#L187)) animate `width`, a layout
property. Fix: a plain ease-out at 400–500ms for `bar-grow`; `transform: scaleX` with
`origin-left` for the balance bars.

### 12. Tab bar labels change weight when active (fixed in #56)

[AppShell.tsx:21](../src/components/layout/AppShell.tsx#L21): `font-semibold` vs `font-medium`.
*Measured* label widths shift 0.4–1.5px when a tab becomes active. Use colour only, same weight
(the iOS tab bar does this).

### 13. Motion nits (fixed in #56)

- The + button uses `active:scale-95` ([AppShell.tsx:58](../src/components/layout/AppShell.tsx#L58));
  the kit's `pressable` is 0.97. Use `pressable`.
- `RollingNumber` runs 560ms plus up to 108ms of digit delay, about 670ms per change
  ([RollingNumber.tsx:67](../src/components/common/RollingNumber.tsx#L67)); in the split editor
  the values change on every keystroke, where 400ms reads just as well.
- `pop-in` starts at scale(0.3) ([index.css:478](../src/index.css#L478)); 0.5 reads the same
  without an "appears from nothing" first frame.
- Recording a payment waits for the full bill flight, 620ms plus 315ms of stagger, before the
  sheet closes ([SettleUpDialog.tsx:156](../src/components/dialogs/SettleUpDialog.tsx#L156)),
  so a save never feels faster than about a second. Close at around 600ms and let the last
  bills finish over the page.
- The page transition uses Framer's built-in `easeOut`; the rest of the app uses the much
  stronger `--ease`. Pass `[0.23, 1, 0.32, 1]`.

## Should fix: interface

### 14. Banners push the page down, and one uses an undefined colour token (fixed in #57)

[InstallPrompt.tsx:63](../src/components/layout/InstallPrompt.tsx#L63) (*measured* 92px tall)
appears when `beforeinstallprompt` fires, which on Android is after first paint, and
[OfflineBanner.tsx:15](../src/components/layout/OfflineBanner.tsx#L15) mounts and unmounts with
sync state; both sit above the page with no reserved space and no transition, so content jumps.
`text-warning-ink` on [OfflineBanner.tsx:21](../src/components/layout/OfflineBanner.tsx#L21) is
not a defined token (*measured*: it resolves to the body text colour). Fix: animate the banners'
height with `grid-template-rows: 0fr → 1fr`, or show them as fixed strips; define `--warning-ink`
in both themes or use `text-warning`.

### 15. The dashboard hero repeats one figure three times on phones (fixed in #57)

[Dashboard.tsx:85–126](../src/pages/Dashboard.tsx#L85): "Overall, you're owed US$10.00", "You owe
nothing" and "You're owed US$10.00" stack into a card about 390px tall that fills the first
phone screen (screenshot taken). When one side is zero the stats duplicate the headline. Fix:
below `sm`, show the headline plus one line ("You owe nothing · owed US$10.00"), or hide the stat
that equals the headline; keep the columns from `sm` up.

### 16. "Loading…" text where skeletons belong (fixed in #57)

[Sidebar.tsx:66](../src/components/layout/Sidebar.tsx#L66), [Sidebar.tsx:87](../src/components/layout/Sidebar.tsx#L87),
[Dashboard.tsx:154](../src/pages/Dashboard.tsx#L154): a one-line text placeholder is replaced by
rows, shifting everything below. `RowSkeleton` already exists; size it to the rows.

### 17. Selected options change weight (fixed in #57)

[picker.tsx:75](../src/components/ui/picker.tsx#L75), [FormRows.tsx:136](../src/components/dialogs/FormRows.tsx#L136),
[ActivityPage.tsx:446](../src/pages/ActivityPage.tsx#L446): the chosen row becomes
`font-medium` / `font-semibold`, reflowing its text; the checkmark already marks it. Drop the
weight change.

### 18. Focus indication is inconsistent (fixed in #57)

Most controls use `focus-visible:ring-[3px] ring-ring`. The sheet close uses `focus:ring-2`
(fires on click); the form rows ([FormRows.tsx:50](../src/components/dialogs/FormRows.tsx#L50))
show only `focus-visible:bg-surface-2`, a low-contrast background swap; the desktop category
trigger ([pickers.tsx:125](../src/components/dialogs/pickers.tsx#L125)) draws a 2px ring in
`--ring`, which is 35% alpha. One ring treatment everywhere.

### 19. Nits (fixed in #57)

- Type scale drift: about thirty one-off sizes (`text-[10px]`, `[10.5px]`, `[11px]`, `[11.5px]`,
  `[12px]`, `[12.5px]`, `[13px]`, `[14.5px]`, `[15px]`, `[17px]`, `[26px]`, `[28px]`, `[32px]`,
  `[40px]`, `[44px]`). Many are deliberate iOS sizes; declaring them as theme tokens keeps them
  consistent and greppable.
- `font-synthesis` is unset (*measured* `weight style small-caps`) and Geist Variable ships no
  italic, so the italic comment quote in [ActivityPage.tsx:295](../src/pages/ActivityPage.tsx#L295)
  is a synthesized oblique. Set `font-synthesis: none` on `html` and style the quote without italics.
- The system theme switch ([main.tsx:75](../src/main.tsx#L75)) toggles `.dark` with every colour
  transition still enabled; suppress transitions for one frame while switching.
- The "With" pill in Add expense gates the whole form (Save stays disabled until a group or
  friend is chosen) but looks like any other control; a brand tint while empty would say so.
- `pointer-coarse:` (Tailwind's built-in) and the project's `coarse:` variant are both in use
  ([Sidebar.tsx:33](../src/components/layout/Sidebar.tsx#L33), [Misc.tsx:160](../src/components/common/Misc.tsx#L160)); pick one.

## Not checked

The row-rise stagger was observed with a one-row list only, so the 300ms spread is from the
code. iPad behaviour is inferred from the computed 14px size, not a device. Real touch gestures
(the swipe-to-delete spring, sheet drag), sound levels, haptics and the Charts page's hover
scrub were reviewed in code only. No screen-reader pass was made.
