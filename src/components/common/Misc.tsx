import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useRef, useState, type ReactNode } from "react";
import {
  Armchair, ArrowLeftRight, Baby, BedDouble, Bike, Car, CarTaxiFront, ChevronLeft, CircleDashed, CircleParking, Clapperboard, Coffee, Droplets, FileText, Film, Flame, Fuel,
  Gamepad2, Gift, GraduationCap, Hammer, Heart, House, Info, KeyRound, Landmark, Music, PawPrint, Plane, Receipt, Shirt, ShieldCheck, ShoppingBasket, Smartphone,
  Sparkles, SprayCan, Stethoscope, TrainFront, Trash2, Trophy, Tv, UtensilsCrossed, Wifi, Wine, Wrench, Zap, type LucideIcon,
} from "lucide-react";
import { Link } from "react-router";
import { categoryBySlug } from "@convex/lib/categories";
import { useDocumentTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { tint } from "./Avatars";

export function EmptyState({ icon: Icon, title, description, action, className }: { icon?: LucideIcon; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("card flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      {Icon ? (
        <div className="bg-brand-soft text-brand mb-4 flex size-12 items-center justify-center rounded-full">
          <Icon className="size-5" />
        </div>
      ) : null}
      <h2 className="text-text text-base font-semibold">{title}</h2>
      {description ? <p className="text-text-muted mt-1 max-w-sm text-sm">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** Where a pushed page's back button goes, and what it is called (the page it returns to). */
export type BackLink = { to: string; label: string };

/** The row above a pushed page's title: the back button, and any page actions in `trailing`. */
export function PageNav({ back, trailing, className }: { back: BackLink; trailing?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-2 flex items-center", className)}>
      {/* The label is a group's or a friend's name: it shrinks and truncates instead of pushing the page wider. */}
      <Button variant="ghost" size="sm" asChild className="text-text-muted -ml-2.5 min-w-0 shrink coarse:pl-1.5">
        <Link to={back.to}>
          <ChevronLeft className="size-5" /> <span className="truncate">{back.label}</span>
        </Link>
      </Button>
      {trailing ? <div className="ml-auto flex items-center gap-1">{trailing}</div> : null}
    </div>
  );
}

/**
 * Every page's title block: a large title on phones, with a back row above it on a pushed page
 * (`back` given). Search lives in the sticky top bar (src/components/layout/TopBar.tsx).
 */
export function PageHeader({ title, tabTitle, subtitle, leading, actions, back, className }: { title: ReactNode; /** The tab's title, when the heading is not one (the dashboard's greeting). */ tabTitle?: string; subtitle?: ReactNode; leading?: ReactNode; actions?: ReactNode; back?: BackLink; className?: string }) {
  useDocumentTitle(tabTitle ?? (typeof title === "string" ? title : undefined));
  return (
    <div className={cn("mb-5", className)}>
      {back ? <PageNav back={back} /> : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          {leading}
          <div className="min-w-0 flex-1">
            <h1 className="text-text text-[28px] leading-tight font-semibold tracking-[-0.02em] sm:text-2xl">{title}</h1>
            {subtitle ? <div className="text-text-muted mt-0.5 text-sm">{subtitle}</div> : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

/** One hue per top-level category so a list of expenses reads as a gentle, varied palette. */
const CATEGORY_HUES: Record<string, number> = {
  home: 40,
  transportation: 230,
  food: 20,
  entertainment: 330,
  utilities: 90,
  life: 150,
  general: 270,
  uncategorized: 60,
};

/**
 * Every icon a category can name (convex/lib/categories.ts), imported
 * statically: one bundle instead of a lazy chunk per icon, so the app shell
 * the service worker precaches stays small and no icon is missing offline.
 */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Armchair, ArrowLeftRight, Baby, BedDouble, Bike, Car, CarTaxiFront, CircleDashed, CircleParking, Clapperboard, Coffee, Droplets, FileText, Film, Flame, Fuel,
  Gamepad2, Gift, GraduationCap, Hammer, Heart, House, KeyRound, Landmark, Music, PawPrint, Plane, Receipt, Shirt, ShieldCheck, ShoppingBasket, Smartphone,
  Sparkles, SprayCan, Stethoscope, TrainFront, Trash2, Trophy, Tv, UtensilsCrossed, Wifi, Wine, Wrench, Zap,
};

export function CategoryIcon({ slug, className, size = "md" }: { slug: string; className?: string; size?: "sm" | "md" | "lg" }) {
  const sz = { sm: "size-7 rounded-lg [&>svg]:size-3.5", md: "size-10 rounded-xl [&>svg]:size-[18px]", lg: "size-12 rounded-[14px] [&>svg]:size-[22px]" }[size];
  if (slug === "payment") {
    return (
      <div className={cn("flex shrink-0 items-center justify-center", sz, className)} style={tint(160)} role="img" title="Payment" aria-label="Payment">
        <ArrowLeftRight strokeWidth={1.75} />
      </div>
    );
  }
  const cat = categoryBySlug(slug);
  const Icon = CATEGORY_ICONS[cat.icon] ?? Receipt;
  return (
    <div className={cn("flex shrink-0 items-center justify-center", sz, className)} style={tint(CATEGORY_HUES[cat.parent] ?? 60)} role="img" title={cat.name} aria-label={cat.name}>
      <Icon strokeWidth={1.75} />
    </div>
  );
}

/**
 * A button label that changes while the action runs ("Save" → "Saving…"). Both sit in one grid cell and the
 * idle one is hidden, so the button keeps the longer one's width and the buttons beside it do not move.
 */
export function BusyLabel({ busy, idle, pending }: { busy: boolean; idle: ReactNode; pending: ReactNode }) {
  return (
    <span className="inline-grid justify-items-center">
      <span className={cn("col-start-1 row-start-1", busy && "invisible")}>{idle}</span>
      <span className={cn("col-start-1 row-start-1", !busy && "invisible")}>{pending}</span>
    </span>
  );
}

/** A row is the height of an ExpenseRow (py-2.5 around a 40px tile), so the list does not grow when it lands. */
export function RowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="card divide-y px-1">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-2.5">
          <Skeleton className="size-10 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/5" />
          </div>
          <Skeleton className="h-3.5 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder rows for a short list of groups or friends in a card: an avatar tile and a name, the height of a row. */
export function ListRowSkeleton({ count = 3 }: { count?: number }) {
  return (
    <ul className="p-1" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="flex min-h-11 items-center gap-3 px-3 py-2">
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="h-3 w-28" />
        </li>
      ))}
    </ul>
  );
}

/**
 * A banner that appears or goes grows and collapses in normal flow, the way a list row does
 * (ExpenseRow), so the page below slides instead of jumping. Nothing plays for one already there
 * when the page opens (initial={false}); the content is unmounted once shut.
 */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open ? (
        <m.div
          key="content"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          // It goes quicker than it comes: by then the person has read it, or dismissed it.
          exit={{ height: 0, opacity: 0, transition: reduce ? { duration: 0 } : { duration: 0.22, ease: [0.23, 1, 0.32, 1] } }}
          transition={reduce ? { duration: 0 } : { duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
          style={{ overflow: "hidden" }}
        >
          {children}
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}

export function Section({ title, children, actions, className }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={cn("card", className)}>
      {title ? (
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-text text-footnote font-semibold">{title}</h2>
          {actions}
        </div>
      ) : null}
      <div>{children}</div>
    </section>
  );
}

/**
 * Small (i) icon that explains a setting: on hover (desktop) and on tap (touch). On touch screens an
 * invisible ring widens the 20px icon to a 40px tap area.
 */
export function InfoHint({ text, label = "What does this do?", className }: { text: ReactNode; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState(false);
  const hint = useRef<HTMLButtonElement>(null);
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* Radix closes a tooltip when anything around its trigger scrolls, and keyboard focus arriving scrolls the page: it stays while the hint shows that focus. */}
      <Tooltip open={tip && !open} onOpenChange={(o) => setTip(o || Boolean(hint.current?.matches(":focus-visible")))}>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              ref={hint}
              type="button"
              aria-label={label}
              onClick={stop}
              onKeyDown={(e) => {
                stop(e);
                // Radix has asked to close by now, and was turned down above.
                if (e.key === "Escape") setTip(false);
              }}
              className={cn("text-text-faint hover:text-text focus-visible:ring-ring relative inline-flex size-5 shrink-0 after:absolute after:-inset-2.5 pointer-fine:after:hidden items-center justify-center rounded-full align-middle outline-none focus-visible:ring-[3px]", className)}
            >
              <Info className="size-3.5" />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="top" align="start" className="max-w-72 text-left leading-snug">
          {text}
        </TooltipContent>
      </Tooltip>
      <PopoverContent side="top" align="start" className="w-72 p-3 text-xs leading-snug">
        {text}
      </PopoverContent>
    </Popover>
  );
}

export function Field({ label, htmlFor, hint, info, error, children, className }: { label: string; htmlFor?: string; hint?: string; info?: ReactNode; error?: string | null; children: ReactNode; className?: string }) {
  // A <label> only when there is one control to point it at; over a group of buttons (the Style swatches) it is plain text.
  const Label = htmlFor ? "label" : "div";
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label {...(htmlFor ? { htmlFor } : {})} className="text-text flex items-center gap-1 text-sm font-medium">
        {label}
        {info ? <InfoHint text={info} /> : null}
      </Label>
      {children}
      {/* Its own node: the alert is inserted (and so announced), not the hint's <p> restyled. */}
      {error ? <p role="alert" className="text-danger text-xs">{error}</p> : null}
      {hint && !error ? <p className="text-text-faint text-xs">{hint}</p> : null}
    </div>
  );
}
