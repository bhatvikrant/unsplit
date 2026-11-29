import { m, useReducedMotion } from "framer-motion";
import { Activity, LayoutDashboard, Plus, ReceiptText, CircleEllipsis } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useSearchParams, type NavLinkProps } from "react-router";
import { RowSkeleton } from "@/components/common/Misc";
import { DialogProvider, useDialogs } from "@/components/dialogs/DialogProvider";
import { CommandPaletteContext } from "@/lib/commandPalette";
import { takeHandoff } from "@/lib/handoff";
import { useMe } from "@/lib/hooks";
import { warm, warmLazyChunks } from "@/lib/lazy";
import { applyTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { InstallBanner } from "./InstallPrompt";
import { OfflineBanner } from "./OfflineBanner";
import { useQuickActions } from "./quickActions";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

// The palette and cmdk are not in the app shell's chunk (see lib/lazy.ts).
const CommandPalette = lazy(warm(() => import("./CommandPalette").then((x) => ({ default: x.CommandPalette }))));

const tabClass = ({ isActive }: { isActive: boolean }) =>
  cn("flex h-full flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium", isActive ? "text-brand" : "text-text-faint");

/** A tab bar item fills its cell; tapping the tab already open scrolls its page back to the top. */
function Tab({ to, end, children }: { to: string; end?: boolean; children: ReactNode }) {
  const { pathname } = useLocation();
  const active = end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
  const onClick: NavLinkProps["onClick"] = (e) => {
    if (!active) return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <NavLink to={to} end={end} className={tabClass} onClick={onClick}>
      {children}
    </NavLink>
  );
}

/** Phone-only bottom navigation with the add-expense button in the middle. */
function MobileTabBar() {
  // On a group or friend page, the + button starts an expense in that context.
  const { addExpense } = useQuickActions();
  return (
    <nav aria-label="Primary" className="bg-background/85 safe-bottom fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-xl lg:hidden">
      <div className="grid h-14 grid-cols-5 items-center">
        <Tab to="/dashboard">
          <LayoutDashboard className="size-5" /> Home
        </Tab>
        <Tab to="/activity">
          <Activity className="size-5" /> Activity
        </Tab>
        <div className="flex justify-center">
          <button
            type="button"
            aria-label="Add expense"
            onClick={addExpense}
            className="pressable bg-brand shadow-btn -mt-6 flex size-12 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <Plus className="text-on-brand size-6" strokeWidth={2.25} />
          </button>
        </div>
        <Tab to="/expenses" end>
          <ReceiptText className="size-5" /> Expenses
        </Tab>
        <Tab to="/account">
          <CircleEllipsis className="size-5" /> More
        </Tab>
      </div>
    </nav>
  );
}

function isTypingTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

/**
 * Owns the search palette: the top bar's search box and every page header's search button open
 * it through CommandPaletteContext. ⌘K / Ctrl+K toggles it from anywhere; "/" opens it outside a
 * text field.
 */
function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // Mounted on first open and kept mounted after, so closing still animates.
  const [mounted, setMounted] = useState(false);
  if (open && !mounted) setMounted(true);
  const value = useMemo(() => ({ open: () => setOpen(true) }), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (k === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <CommandPaletteContext.Provider value={value}>
      {children}
      {mounted ? (
        <Suspense fallback={null}>
          <CommandPalette open={open} onOpenChange={setOpen} />
        </Suspense>
      ) : null}
    </CommandPaletteContext.Provider>
  );
}

/**
 * `?add=expense` (the home-screen shortcut) opens the add-expense dialog once, then clears itself.
 * So does a handoff from UnMoney waiting since /expenses/new (src/lib/handoff.ts).
 */
function ShortcutActions() {
  const dialogs = useDialogs();
  const [params, setParams] = useSearchParams();
  const handedOff = useRef(false);
  useEffect(() => {
    if (handedOff.current) return;
    const h = takeHandoff();
    if (!h) return;
    handedOff.current = true;
    dialogs.addExpense({ handoff: h });
  }, [dialogs]);
  useEffect(() => {
    if (params.get("add") !== "expense") return;
    dialogs.addExpense();
    const next = new URLSearchParams(params);
    next.delete("add");
    setParams(next, { replace: true });
  }, [params, setParams, dialogs]);
  return null;
}

/**
 * Each page settles in with a short rise and fade; none under reduced motion. Keyed by section
 * (/groups/:id), not the full path, so the tabs of one group swap in place instead of fading the
 * shared header out and back in on every click.
 */
function PageTransition() {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  if (reduce) return <Outlet />;
  const section = pathname.split("/").slice(0, 3).join("/");
  return (
    <m.div key={section} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}>
      <Outlet />
    </m.div>
  );
}

export function AppShell() {
  // The dialogs and pages split out of this chunk are fetched once the shell is idle (lib/lazy.ts).
  useEffect(() => {
    (window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 0)))(warmLazyChunks);
  }, []);
  // The account's look (Style page), the moment it is saved: the offline layer shows the change before the server has it.
  const style = useMe()?.style;
  useEffect(() => {
    if (style) applyTheme(style);
  }, [style]);
  return (
    <DialogProvider>
      <CommandPaletteProvider>
        <ShortcutActions />
        <div className="page-pattern flex min-h-dvh">
          <Sidebar />
          <div className="min-w-0 flex-1">
            {/* Pinned to the top of every page: a solid strip in the page colour, no blur. */}
            <header className="bg-background sticky top-0 z-20 border-b">
              <TopBar />
            </header>
            <main className="px-4 pt-4 pb-[calc(var(--tabbar-h)+1.5rem)] sm:px-6 lg:px-8 lg:pt-5 lg:pb-12" id="main">
              <div className="mx-auto w-full max-w-[1040px]">
                <OfflineBanner />
                <InstallBanner />
                {/* Above the outlet, so a lazy page's chunk loads behind the current page (see pages/lazy.ts). */}
                <Suspense fallback={<RowSkeleton />}>
                  <PageTransition />
                </Suspense>
              </div>
            </main>
          </div>
        </div>
        <MobileTabBar />
      </CommandPaletteProvider>
    </DialogProvider>
  );
}
