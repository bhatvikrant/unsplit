"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { focusSheet, sheetBottomClass, useVisibleViewport } from "@/lib/visible-viewport"
import { Drawer as DrawerPrimitive } from "vaul"

/**
 * Bottom sheet (vaul): slides up from the bottom edge, drags to dismiss, locks the page behind it.
 * Phone-only by convention; desktop keeps Dialog / Popover / Select. Kept to shadcn's shape so a
 * ResponsiveDialog can be built on it.
 */
/**
 * True inside an open vaul sheet. A sheet opened from inside another one must be vaul's NestedRoot:
 * a plain Root unlocks the page behind when it closes (vaul restores `body` as if it were the last
 * sheet), so the outer sheet is left over a scrollable page, and on iOS the next drag on a sheet
 * scrolls the page instead of moving the sheet.
 */
const InDrawerContext = React.createContext(false)

function Drawer({ children, ...props }: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  const nested = React.use(InDrawerContext)
  const Root = nested ? DrawerPrimitive.NestedRoot : DrawerPrimitive.Root
  return (
    <Root data-slot="drawer" {...props}>
      <InDrawerContext value={true}>{children}</InDrawerContext>
    </Root>
  )
}

function DrawerTrigger({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

function DrawerOverlay({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return <DrawerPrimitive.Overlay data-slot="drawer-overlay" className={cn("fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-[2px]", className)} {...props} />
}

function DrawerContent({ className, children, ...props }: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  useVisibleViewport()
  return (
    <DrawerPortal>
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        onOpenAutoFocus={focusSheet}
        className={cn("bg-surface shadow-pop fixed inset-x-0 z-50 flex h-(--h-content)! max-h-(--sheet-h-picker) flex-col rounded-t-2xl outline-none", sheetBottomClass, className)}
        {...props}
      >
        <div aria-hidden className="bg-line-strong mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  )
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="drawer-header" className={cn("flex items-center justify-between gap-3 px-4 pt-3 pb-2", className)} {...props} />
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="drawer-footer" className={cn("safe-bottom mt-auto flex flex-col gap-2 px-4 pt-2 pb-4", className)} {...props} />
}

function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return <DrawerPrimitive.Title data-slot="drawer-title" className={cn("text-text text-base font-semibold", className)} {...props} />
}

function DrawerDescription({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return <DrawerPrimitive.Description data-slot="drawer-description" className={cn("text-text-muted text-sm", className)} {...props} />
}

export { InDrawerContext, Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerOverlay, DrawerPortal, DrawerTitle, DrawerTrigger }
