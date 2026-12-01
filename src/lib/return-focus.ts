import * as React from "react"

/**
 * A modal opened from code (the + button, a confirmation, Cmd+K) has no trigger for Radix to hand focus
 * back to, so on close focus fell to <body> and a keyboard started again from the top of the page. The
 * modal's root remembers what had focus when `open` turned true, and its content gives it back.
 */
export const OpenerContext = React.createContext<Element | null>(null)

// An item of a menu that is closing is gone a moment later, so the button that opened the menu stands in for it (Radix labels a menu with that button's id).
// The same for a popover, which closes as focus leaves it for the modal (Radix points its button at it with aria-controls while it is open).
function focused(): Element | null {
  const el = document.activeElement
  const menu = el?.closest('[role="menu"][data-state="closed"]')
  const popover = el?.closest('[data-slot="popover-content"]')
  return (menu && document.getElementById(menu.getAttribute("aria-labelledby") ?? "")) || (popover?.id && document.querySelector(`[aria-controls="${popover.id}"]`)) || el
}

/** What had focus when `open` last turned true. Read during render: an autoFocus field inside takes focus before any effect runs. */
export function useOpener(open: boolean | undefined): Element | null {
  const [seen, setSeen] = React.useState<{ open: boolean; opener: Element | null }>({ open: false, opener: null })
  if (Boolean(open) !== seen.open) setSeen({ open: Boolean(open), opener: open ? focused() : seen.opener })
  return seen.opener
}

/**
 * A modal opened from inside one that closes in the same click (a palette action, a + in the phone
 * menu, a picker row) records an opener that is gone a moment later. The closing modal leaves the
 * place it would have gone back to with the modal that took focus. Kept per modal, not in one slot:
 * two can be waiting at once (Cmd+K over a dialog that itself came from Cmd+K).
 */
const handedOn = new WeakMap<Element, Element>()
export const handOnFocus = (el: Element | null) => {
  const taker = document.activeElement?.closest('[role="dialog"], [role="alertdialog"]')
  // Not an element of its own: a sheet closing inside the modal must not replace what the modal was left.
  if (el && taker && !taker.contains(el)) handedOn.set(taker, el)
}

// Not behind a modal that is still open: focus must not go out to the page there. Radix marks what a
// modal covers aria-hidden, but not the ancestors of a live region (<main>, for the offline banner's):
// those hold the nodes it did mark (data-aria-hidden).
const usable = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement && el !== document.body && el.isConnected && !el.closest('[aria-hidden="true"]') && !el.querySelector("[data-aria-hidden]")

/**
 * Focuses `el` without scrolling to it: a shortcut can open a modal with the opener far up the page,
 * and closing must not jump back there. An element that is not a stop of its own (the page's <main>
 * after the skip link) is made focusable for this once: left that way, a click in it would take
 * focus and Tab would start again from its top.
 */
export function focusOnce(el: HTMLElement) {
  el.focus({ preventScroll: true })
  if (document.activeElement === el || el.hasAttribute("tabindex")) return
  el.tabIndex = -1
  el.focus({ preventScroll: true })
  if (document.activeElement === el) el.addEventListener("blur", () => el.removeAttribute("tabindex"), { once: true })
  else el.removeAttribute("tabindex")
}

/**
 * For a modal content's onCloseAutoFocus. Leaves the event alone when there is nothing to go back to
 * (Radix then looks for its trigger), and when something else holds focus by now: another modal that
 * opened as this one closed (Cmd+K, then "Add expense") keeps it, and is handed this one's way back.
 */
export function useReturnFocus() {
  const opener = React.use(OpenerContext)
  return (e: Event) => {
    // Where this modal goes back to: its opener while that is on the page, else what a modal that closed under it left.
    const back = opener?.isConnected && opener !== document.body ? opener : (handedOn.get(e.currentTarget as Element) ?? null)
    const active = document.activeElement
    if (active && active !== document.body) {
      handOnFocus(back)
      return
    }
    if (e.defaultPrevented || !usable(back)) return
    e.preventDefault()
    focusOnce(back)
  }
}
