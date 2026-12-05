"use client"

import * as React from "react"
import { useCommandState } from "cmdk"
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { rank } from "@/components/ui/picker-rank"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { usePhone } from "@/lib/media"
import { handOnFocus } from "@/lib/return-focus"
import { cn } from "@/lib/utils"

/**
 * A select that is Radix `Select` from `sm:` up and a native-style picker sheet below it: a
 * 44px trigger showing the chosen value, then a bottom sheet with a scrim, a title, 48px rows,
 * the selected row ticked, section headings, and (with `searchable`) a search field for long lists.
 *
 * Children are `PickerGroup` / `PickerLabel` / `PickerSeparator` / `PickerItem`, which render as
 * the matching Select parts on desktop and as sheet rows on phones.
 */

type Mode = "select" | "sheet"
const ModeContext = React.createContext<Mode>("select")

type SheetState = {
  value: string
  select: (value: string) => void
}
const SheetContext = React.createContext<SheetState | null>(null)

export type PickerItemProps = {
  value: string
  /** The label; also what the trigger shows once chosen. */
  children: React.ReactNode
  /** Faint text at the row's right (a count, a symbol); not part of the chosen value in the trigger. */
  meta?: React.ReactNode
  /** Icon or avatar at the row's left; shown in the trigger too. */
  icon?: React.ReactNode
  /** Extra words the search field matches on top of the label text. */
  keywords?: string
  disabled?: boolean
  className?: string
  /** Set by the sheet itself, where only part of a long list is in the DOM. */
  "aria-setsize"?: number
  "aria-posinset"?: number
}

function PickerItem({ value, children, meta, icon, disabled, className, "aria-setsize": setSize, "aria-posinset": posInSet }: PickerItemProps) {
  const mode = React.useContext(ModeContext)
  const sheet = React.useContext(SheetContext)
  const selected = sheet?.value === value

  if (mode === "select") {
    return (
      <SelectItem value={value} meta={meta} disabled={disabled} className={className}>
        {icon ? (
          <span className="flex items-center gap-2">
            {icon}
            {children}
          </span>
        ) : (
          children
        )}
      </SelectItem>
    )
  }
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      aria-setsize={setSize}
      aria-posinset={posInSet}
      disabled={disabled}
      data-slot="picker-item"
      data-selected={selected || undefined}
      onClick={() => sheet?.select(value)}
      className={cn(
        "text-text active:bg-surface-2 flex min-h-12 w-full items-center gap-3 px-4 text-left text-subhead outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50",
        "border-line border-b last:border-b-0",
        className,
      )}
    >
      {icon}
      {/* Wraps, not clips: a flex box cannot ellipsize, and a long group or person name (or its "(no group)") is how the row is told apart. */}
      <span className="flex min-w-0 flex-1 items-center gap-2 py-2.5 wrap-anywhere [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-text-muted">{children}</span>
      {meta !== undefined && meta !== null ? <span className="tnum text-text-faint shrink-0 text-sm">{meta}</span> : null}
      <span className="flex size-5 shrink-0 items-center justify-center">{selected ? <CheckIcon className="text-brand size-5" strokeWidth={2.5} /> : null}</span>
    </button>
  )
}

function PickerGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  const mode = React.useContext(ModeContext)
  if (mode === "select") return <SelectGroup className={className}>{children}</SelectGroup>
  return (
    <div role="group" data-slot="picker-group" className={cn("border-line border-b last:border-b-0", className)}>
      {children}
    </div>
  )
}

function PickerLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  const mode = React.useContext(ModeContext)
  if (mode === "select") return <SelectLabel className={className}>{children}</SelectLabel>
  return (
    <div data-slot="picker-label" className={cn("text-text-muted bg-surface sticky top-0 z-10 px-4 pt-3 pb-1.5 text-xs font-semibold", className)}>
      {children}
    </div>
  )
}

function PickerSeparator({ className }: { className?: string }) {
  const mode = React.useContext(ModeContext)
  if (mode === "select") return <SelectSeparator className={className} />
  return <div role="separator" data-slot="picker-separator" className={cn("bg-surface-2 h-2", className)} />
}

/* ---------- walking the children: the trigger label, and the flat list a search filters ---------- */

type Entry = { value: string; label: React.ReactNode; icon?: React.ReactNode; meta?: React.ReactNode; text: string; disabled?: boolean; className?: string }

function textOf(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(" ")
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children)
  return ""
}

function collect(node: React.ReactNode, out: Entry[]) {
  if (node == null || typeof node === "boolean") return
  if (Array.isArray(node)) {
    for (const n of node) collect(n, out)
    return
  }
  if (!React.isValidElement(node)) return
  if (node.type === PickerItem) {
    const p = node.props as PickerItemProps
    out.push({ value: p.value, label: p.children, icon: p.icon, meta: p.meta, disabled: p.disabled, className: p.className, text: `${textOf(p.children)} ${p.keywords ?? ""}` })
    return
  }
  collect((node.props as { children?: React.ReactNode }).children, out)
}

// "_" and "/" count as spaces on both sides: a zone typed the way it is shown ("America/New_York") finds its row, and so does "new york".
function matches(text: string, query: string) {
  const hay = text.toLowerCase().replace(/[_/]/g, " ")
  return query
    .toLowerCase()
    .split(/[\s_/]+/)
    .filter(Boolean)
    .every((w) => hay.includes(w))
}

// A search with no letter in it (" ", "/", "_") is no search: nothing is filtered, the list stays where it is, and the pin does not come and go around it.
const term = (s: string) => (/[^\s_/]/.test(s) ? s.trim() : "")

/* ---------- long lists: only the rows near the viewport are in the DOM ---------- */

const CHUNK = 10
/** A flat sheet list longer than this is drawn in chunks; a shorter one (the currencies, about 150) is mounted whole. */
const WINDOW_OVER = 200

/**
 * A long list of equal rows, CHUNK at a time. A chunk more than a screenful away from the visible
 * part of the listbox it scrolls in is an empty box of the same height, so the scrollbar and every
 * row's place are those of the whole list.
 */
function Chunks({
  count,
  rowHeight,
  pin,
  centre = -1,
  children,
}: {
  count: number
  /** shortcut: an empty chunk is sized from one row's height as CSS, read off the row's classes. Right for one-line rows; if a list gets taller ones, measure a drawn chunk instead. */
  rowHeight: string
  /** Rows whose chunks stay in the DOM wherever the list is scrolled to. */
  pin?: number[]
  /** A row to centre when the list first shows, scrolling the list only, never the page. */
  centre?: number
  children: (index: number) => React.ReactNode
}) {
  const box = React.useRef<HTMLDivElement>(null)
  // The chunks within a screenful of the visible part: [from, to).
  const [near, setNear] = React.useState({ from: 0, to: 0 })
  // The chunk a focused row is in (a sheet row; the popover's focus stays in its field). It and the one on
  // each side stay, so focus is not dropped with a row scrolled away and Tab finds the next row in the DOM.
  const [held, setHeld] = React.useState(-1)
  const chunks = Math.ceil(count / CHUNK)
  const size = (c: number) => Math.min(CHUNK, count - c * CHUNK)

  React.useLayoutEffect(() => {
    const list = box.current?.closest<HTMLElement>('[role="listbox"]')
    const c = Math.floor(centre / CHUNK)
    const chunk = box.current?.children[c]?.getBoundingClientRect()
    if (!list || !chunk) return
    // No row is in the DOM yet: its place and its height come from its chunk's empty box.
    const row = chunk.height / size(c)
    const top = chunk.top - list.getBoundingClientRect().top + (centre % CHUNK) * row
    if (top + row > list.clientHeight) list.scrollTop = top - list.clientHeight / 2 + row / 2
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useLayoutEffect(() => {
    const el = box.current
    const list = el?.closest<HTMLElement>('[role="listbox"]')
    if (!el || !list) return
    const measure = () => {
      const view = list.getBoundingClientRect()
      let from = chunks
      let to = 0
      Array.from(el.children).forEach((chunk, c) => {
        const r = chunk.getBoundingClientRect()
        // A pixel wider than the observer's margin: it reports a chunk that only touches the margin, and only once.
        if (r.bottom < view.top - view.height - 1 || r.top > view.bottom + view.height + 1) return
        from = Math.min(from, c)
        to = c + 1
      })
      // The same span while no chunk crosses the margin, so scrolling inside it changes no state.
      setNear((n) => (n.from === from && n.to === to ? n : { from, to }))
    }
    measure()
    // Calls back when a chunk crosses a screenful from the listbox's edges, not on every scroll frame.
    const io = new IntersectionObserver(measure, { root: list, rootMargin: "100% 0px" })
    for (const chunk of Array.from(el.children)) io.observe(chunk)
    return () => io.disconnect()
  }, [chunks])

  const pinned = new Set(pin?.map((i) => Math.floor(i / CHUNK)))
  return (
    // A blur while the window itself is out of focus is the window's: the row is still the one to come back to.
    <div ref={box} role="presentation" onBlur={(e) => e.currentTarget.contains(e.relatedTarget as Node | null) || !document.hasFocus() || setHeld(-1)}>
      {Array.from({ length: chunks }, (_, c) => {
        const shown = (c >= near.from && c < near.to) || pinned.has(c) || (held >= 0 && Math.abs(c - held) <= 1)
        return (
          <div key={c} role="presentation" onFocus={() => setHeld(c)} style={shown ? undefined : { height: `calc(${size(c)} * ${rowHeight})` }}>
            {shown ? Array.from({ length: size(c) }, (_, k) => children(c * CHUNK + k)) : null}
          </div>
        )
      })}
    </div>
  )
}

/* ---------- the sheet ---------- */

/**
 * True when the choice just made put the cursor in a text field (New group's name field). Then the
 * picker leaves focus there as it closes, instead of handing it back to its trigger.
 */
function typingElsewhere() {
  const el = document.activeElement
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)
}

export type PickerSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The button that opens the sheet; rendered as-is with the open handler attached. */
  trigger: React.ReactElement
  title: React.ReactNode
  value: string
  onValueChange: (value: string) => void
  /** Adds a search field at the top for long lists; matching rows show as one flat list. */
  searchable?: boolean
  searchPlaceholder?: string
  /** Default true: choosing a row closes the sheet. False keeps it open with a Done button (the repeat picker). */
  closeOnSelect?: boolean
  /** Below the list, inside the sheet (the repeat picker's reminder checkbox). */
  footer?: React.ReactNode
  children: React.ReactNode
}

function PickerSheet({ open, onOpenChange, trigger, title, value, onValueChange, searchable, searchPlaceholder = "Search", closeOnSelect = true, footer, children }: PickerSheetProps) {
  const [query, setQuery] = React.useState("")
  // Choosing a row closes the sheet the way its own Close button does. Setting `open` to false
  // instead skips vaul's nested-close step, which leaves the sheet underneath (Add expense) shrunk
  // back as if this one were still on top of it.
  const closeRef = React.useRef<HTMLButtonElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const state = React.useMemo<SheetState>(
    () => ({
      value,
      select: (v) => {
        onValueChange(v)
        if (!closeOnSelect) return
        if (closeRef.current) closeRef.current.click()
        else onOpenChange(false)
      },
    }),
    [value, onValueChange, closeOnSelect, onOpenChange],
  )
  // Centre the chosen row when the list mounts, i.e. the sheet opens (the currency list is 150
  // rows), scrolling the list only, never the page. A callback ref: the portal's DOM exists by then.
  // A list drawn in chunks has no row in the DOM yet and has centred itself (Chunks).
  const scroller = React.useRef<HTMLDivElement | null>(null)
  const listRef = React.useCallback((list: HTMLDivElement | null) => {
    scroller.current = list
    const el = list?.querySelector<HTMLElement>("[data-selected]")
    if (!list || !el) return
    const top = el.offsetTop - list.offsetTop
    if (top + el.offsetHeight > list.clientHeight) list.scrollTop = top - list.clientHeight / 2 + el.offsetHeight / 2
  }, [])
  const q = term(query)
  const all = React.useMemo(() => {
    const out: Entry[] = []
    collect(children, out)
    return out
  }, [children])
  const filtered = React.useMemo(() => (q ? all.filter((e) => matches(e.text, q)) : null), [all, q])
  // Only a flat list is windowed: a chunk has no place for a group, a label or a separator.
  const windowed = all.length > WINDOW_OVER && React.Children.toArray(children).every((c) => React.isValidElement(c) && c.type === PickerItem)
  const rows = filtered ?? all

  return (
    <Drawer
      open={open}
      onOpenChange={(o) => {
        if (!o) setQuery("")
        onOpenChange(o)
      }}
    >
      <DrawerTrigger asChild ref={triggerRef}>{trigger}</DrawerTrigger>
      <DrawerContent
        className={cn(searchable && "h-(--sheet-h-picker)!")}
        // Focus goes back to the trigger on close, unless the choice moved it on (New group opens a
        // sheet with its name field focused, and the keyboard must stay up for it). That sheet is
        // left the trigger to go back to: the row it was opened from is gone with this one.
        onCloseAutoFocus={(e) => {
          if (!typingElsewhere()) return
          e.preventDefault()
          handOnFocus(triggerRef.current)
        }}
      >
        <DrawerClose asChild>
          <button ref={closeRef} type="button" hidden tabIndex={-1} aria-hidden />
        </DrawerClose>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          {closeOnSelect ? null : (
            <DrawerClose asChild>
              <button type="button" className="text-brand -mr-2 min-h-11 px-2 text-subhead font-semibold select-none">
                Done
              </button>
            </DrawerClose>
          )}
        </DrawerHeader>
        <DrawerDescription className="sr-only">Choose one.</DrawerDescription>
        {searchable ? (
          <div className="px-4 pb-2">
            <div className="bg-surface-2 flex h-11 items-center gap-2 rounded-[10px] px-3">
              <SearchIcon className="text-text-faint size-4 shrink-0" />
              <input
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-label={searchPlaceholder}
                placeholder={searchPlaceholder}
                value={query}
                onChange={(e) => {
                  // A search starts at its first match, as in the popover; a space that leaves the search as it was moves nothing. Here, not in an effect: Chunks measures right after the render and must see the new offset.
                  if (scroller.current && term(e.target.value) !== q) scroller.current.scrollTop = 0
                  setQuery(e.target.value)
                }}
                className="text-text placeholder:text-text-faint h-full min-w-0 flex-1 bg-transparent text-base outline-none"
              />
            </div>
          </div>
        ) : null}
        <ModeContext.Provider value="sheet">
          <SheetContext.Provider value={state}>
            <div ref={listRef} role="listbox" aria-label={typeof title === "string" ? title : undefined} className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", !footer && "safe-bottom pb-2")}>
              {filtered?.length === 0 ? <p className="text-text-muted px-4 py-8 text-center text-sm">No match.</p> : null}
              {windowed ? (
                // 3rem is PickerItem's min-h-12. Kept mounted while the search finds nothing, so the chosen row is centred on opening only.
                // While a search is on its first three chunks stay: a keystroke sends the list to its top, a frame before the observer reports it.
                // shortcut: three chunks fill a list up to 1440px tall (a phone-width window of about 1750px); a taller one shows an empty band under them for that frame. Measure in the keystroke's own commit if such a window matters.
                <Chunks count={rows.length} rowHeight="3rem" centre={rows.findIndex((e) => e.value === value)} pin={q ? [0, CHUNK, 2 * CHUNK] : undefined}>
                  {(i) => {
                    const e = rows[i]
                    return (
                      // Every chunk's last row is a :last-child; only the list's last row goes without its divider.
                      <PickerItem key={e.value} value={e.value} icon={e.icon} meta={e.meta} disabled={e.disabled} aria-setsize={rows.length} aria-posinset={i + 1} className={cn(e.className, i < rows.length - 1 && "last:border-b")}>
                        {e.label}
                      </PickerItem>
                    )
                  }}
                </Chunks>
              ) : filtered ? (
                filtered.map((e) => (
                  <PickerItem key={e.value} value={e.value} icon={e.icon} meta={e.meta} disabled={e.disabled} className={e.className}>
                    {e.label}
                  </PickerItem>
                ))
              ) : (
                children
              )}
            </div>
          </SheetContext.Provider>
        </ModeContext.Provider>
        {footer ? <div className="safe-bottom border-line border-t px-4 pt-3 pb-4">{footer}</div> : null}
      </DrawerContent>
    </Drawer>
  )
}

/* ---------- the desktop popover's search and list ---------- */

/**
 * cmdk keeps the field, the keys and the highlight. The match and the order come from `rank`
 * (`shouldFilter={false}`): cmdk does both by hiding and moving item nodes, which needs every item in the DOM.
 */
function SearchList({ entries, value, placeholder, onChoose }: { entries: Entry[]; value: string; placeholder: string; onChoose: (value: string) => void }) {
  const [query, setQuery] = React.useState("")
  const rows = rank(entries, query)
  const list = React.useRef<HTMLDivElement>(null)
  // A search starts at its top, where its first row is highlighted. A passive effect: cmdk first scrolls to the row that was highlighted before the keystroke, if it is still listed.
  React.useEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [query])
  return (
    <Command label={placeholder} shouldFilter={false}>
      <CommandInput placeholder={placeholder} onValueChange={setQuery} />
      <CommandList ref={list}>
        <CommandEmpty>No match.</CommandEmpty>
        {/* cmdk hides a group with no match only while it filters: left in, its padding would show under "No match." */}
        {rows.length ? (
          <CommandGroup>
            <SearchRows rows={rows} value={value} onChoose={onChoose} />
          </CommandGroup>
        ) : null}
      </CommandList>
    </Command>
  )
}

function SearchRows({ rows, value, onChoose }: { rows: Entry[]; value: string; onChoose: (value: string) => void }) {
  const active = useCommandState((s) => s.value)
  // cmdk holds an item's value trimmed.
  const at = rows.findIndex((e) => e.value.trim() === active)
  // cmdk moves the highlight to the first row when the highlighted node leaves the DOM, so the row it was on
  // before stays as well. Kept while rendering: a deferred value falls behind keys that arrive back to back.
  const [last, setLast] = React.useState({ at, was: at })
  if (last.at !== at) setLast({ at, was: last.at })
  const was = last.was
  const beside = (i: number, by: 1 | -1) => {
    do i += by
    while (rows[i]?.disabled)
    return i
  }
  // cmdk finds a key's row among the item nodes in the DOM, in their order: the next and the previous
  // one, the first (Home) and the last (End). Those stay in the DOM wherever the list is scrolled to,
  // and so does the chunk on each side of the highlight: cmdk scrolls to it in the keystroke's own
  // commit, a frame before the observer reports the new place.
  const pin = [at, was].flatMap((i) => [beside(i, -1), i, beside(i, 1)]).concat(beside(-1, 1), beside(rows.length, -1), at - CHUNK, at + CHUNK)
  return (
    // 2rem is the h-8 on each row: fixed, so a browser's minimum font size cannot make a row taller than its chunk's empty box.
    <Chunks count={rows.length} rowHeight="2rem" pin={pin}>
      {(i) => {
        const e = rows[i]
        return (
          <CommandItem key={e.value} value={e.value} disabled={e.disabled} className="h-8" aria-setsize={rows.length} aria-posinset={i + 1} onSelect={() => onChoose(e.value)}>
            {e.icon}
            <span className="min-w-0 flex-1 truncate">{e.label}</span>
            {e.meta !== undefined && e.meta !== null ? <span className="text-text-faint ml-auto">{e.meta}</span> : null}
            {e.value === value ? <CheckIcon className="ml-1 size-4" /> : null}
          </CommandItem>
        )
      }}
    </Chunks>
  )
}

/* ---------- the Select-compatible picker ---------- */

export type PickerProps = {
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  /** Sheet title; falls back to the aria-label, then the placeholder. */
  title?: string
  searchable?: boolean
  searchPlaceholder?: string
  /** Applied to the trigger in both modes. The phone trigger keeps its 44px minimum regardless. */
  className?: string
  id?: string
  "aria-label"?: string
  children: React.ReactNode
}

function Picker({ value, onValueChange, placeholder, disabled, title, searchable, searchPlaceholder, className, id, "aria-label": ariaLabel, children }: PickerProps) {
  const phone = usePhone()
  const [open, setOpen] = React.useState(false)

  // Desktop, long lists (time zones): a popover with a search field; the Select below has only type-ahead.
  if (!phone && searchable) {
    const entries: Entry[] = []
    collect(children, entries)
    const chosen = value ? entries.find((e) => e.value === value) : undefined
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            id={id}
            role="combobox"
            aria-label={ariaLabel}
            aria-expanded={open}
            disabled={disabled}
            data-slot="picker-trigger"
            className={cn(
              "bg-surface shadow-card text-text hover:bg-surface-2 focus-visible:ring-ring flex h-9 w-full items-center justify-between gap-2 rounded-[10px] px-3 text-left text-sm coarse:min-h-11 outline-none select-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50",
              !chosen && "text-text-faint",
              className,
            )}
          >
            <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
              {chosen?.icon}
              <span className="min-w-0 truncate">{chosen ? chosen.label : placeholder}</span>
            </span>
            <ChevronDownIcon className="text-text-faint size-4 shrink-0" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) min-w-[260px] p-0" align="start">
          <SearchList
            entries={entries}
            value={value}
            placeholder={searchPlaceholder ?? "Search"}
            onChoose={(v) => {
              onValueChange(v)
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
    )
  }

  if (!phone) {
    return (
      <Select value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectTrigger id={id} aria-label={ariaLabel} className={className}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent
          // As in the sheet: when the choice moved focus on (New group's name field), it stays there.
          onCloseAutoFocus={(e) => {
            if (typingElsewhere()) e.preventDefault()
          }}
        >
          <ModeContext.Provider value="select">{children}</ModeContext.Provider>
        </SelectContent>
      </Select>
    )
  }

  const entries: Entry[] = []
  collect(children, entries)
  const chosen = value ? entries.find((e) => e.value === value) : undefined
  const sheetTitle = title ?? ariaLabel ?? placeholder ?? "Choose"

  return (
    <PickerSheet
      open={open}
      onOpenChange={setOpen}
      title={sheetTitle}
      value={value}
      onValueChange={onValueChange}
      searchable={searchable}
      searchPlaceholder={searchPlaceholder}
      trigger={
        <button
          type="button"
          id={id}
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="listbox"
          disabled={disabled}
          data-slot="picker-trigger"
          data-placeholder={chosen ? undefined : ""}
          className={cn(
            "bg-surface shadow-ring text-text active:bg-surface-2 flex w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left text-base outline-none select-none focus-visible:shadow-[0_0_0_2px_var(--text-muted),0_0_0_4px_var(--line-strong)] disabled:cursor-not-allowed disabled:opacity-50",
            !chosen && "text-text-faint",
            className,
            "min-h-11",
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
            {chosen?.icon}
            <span className="min-w-0 truncate [&>svg]:mr-2 [&>svg]:inline [&>svg]:size-4 [&>svg]:align-[-2px] [&>svg]:text-text-muted">{chosen ? chosen.label : placeholder}</span>
          </span>
          <ChevronDownIcon className="text-text-faint size-4 shrink-0" />
        </button>
      }
    >
      {children}
    </PickerSheet>
  )
}

export { Picker, PickerGroup, PickerItem, PickerLabel, PickerSeparator, PickerSheet }
