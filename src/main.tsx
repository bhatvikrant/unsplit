import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { domMax, LazyMotion, MotionConfig } from "framer-motion";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { toast } from "sonner";
import { registerSW } from "virtual:pwa-register";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import { AppToaster } from "@/components/layout/AppToaster";
import { DataToggle } from "@/components/layout/DataToggle";
import { FullPageLoader } from "@/components/layout/RequireAuth";
import { TooltipProvider } from "@/components/ui/tooltip";
import { OfflineProvider } from "@/offline/context";
import { OfflineStore } from "@/offline/store";
import { SyncEngine } from "@/offline/sync";
import { applyTheme } from "@/lib/theme";
import { router } from "./App";
import "./index.css";
// Catches the browser's install event before React mounts (see useInstall).
import "@/lib/install";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

// Components animate with `m.*`, never `motion.*` (`strict` throws on one in dev). The features are
// bundled, not loaded async: until they arrive, `m` elements render in their `initial` state, so the
// login card and every page body would sit at opacity 0 on a cold first visit and then pop in.
// MotionConfig: when the system asks for reduced motion, `m.*` keeps opacity and colour and drops
// movement, as index.css does for the CSS animations.
// Offline layer: last known data in IndexedDB, writes queued until the server takes them.
const store = new OfflineStore();
const engine = new SyncEngine(convex, store);

// App shell served by the service worker when there is no network. A new
// build is offered, not forced: the queue in IndexedDB survives the reload.
const offerUpdate = () =>
  toast("A new version of UnSplit is ready", {
    id: "sw-update",
    duration: Infinity,
    action: { label: "Update", onClick: () => void updateSW(true) },
  });

let swRegistration: ServiceWorkerRegistration | undefined;
let lastUpdateCheck = 0;

// The browser only looks for a new sw.js on a full page load, which an
// installed app never does: it is suspended in the background and resumed
// in place. So check ourselves whenever the app comes back to the front
// (and hourly while it stays there), throttled so a quick app switch does
// not refetch sw.js every time.
const checkForUpdate = () => {
  if (!swRegistration || !navigator.onLine) return;
  const now = Date.now();
  if (now - lastUpdateCheck < 60 * 1000) return;
  lastUpdateCheck = now;
  // A build found earlier but dismissed is still waiting; offer it again.
  if (swRegistration.waiting) offerUpdate();
  void swRegistration.update().catch(() => {});
};

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh: offerUpdate,
  onRegisteredSW(_url, registration) {
    swRegistration = registration;
    if (!registration) return;
    // An installed app can stay open for days; look for a new build hourly.
    setInterval(checkForUpdate, 60 * 60 * 1000);
  },
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") checkForUpdate();
});
window.addEventListener("focus", checkForUpdate);
window.addEventListener("online", checkForUpdate);

// The look chosen on the Style page, from this device's cache until the account loads (AppShell applies
// the saved one). On "system" the page follows the device; while that flips, the colour transitions are
// held (index.css, .no-transitions) so the whole page doesn't fade over at once.
applyTheme();
const root = document.documentElement;
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  root.classList.add("no-transitions");
  applyTheme();
  void root.offsetWidth; // a style flush with the new colours in place, before transitions come back
  root.classList.remove("no-transitions");
});

// iOS Safari only applies :active (the pressed look on rows and buttons) once a touchstart
// listener exists somewhere on the page.
document.addEventListener("touchstart", () => {}, { passive: true });

// A press marks the page and a key clears the mark. A focused control has its scroll margin only without the mark
// (index.css, under "--tabbar-h"): the keyboard never parks focus under a bar, and nothing a pointer does moves the page.
// mousedown too: after a drag, Safari sends the next press without a pointerdown. Only with a button or a finger down:
// framer-motion makes a pointerdown up for Enter on a control with a press gesture. Not a modifier on its own: Windows
// repeats a held one, and that would clear the mark under a Ctrl or Shift click.
const press = (e: MouseEvent) => e.buttons && (root.dataset.pointer = "");
window.addEventListener("pointerdown", press, { capture: true, passive: true });
window.addEventListener("mousedown", press, { capture: true, passive: true });
window.addEventListener("keydown", (e) => /^(Shift|Control|Alt(Graph)?|Meta)$/.test(e.key) || delete root.dataset.pointer, true);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <ConvexAuthProvider client={convex}>
          <OfflineProvider store={store} engine={engine} fallback={<FullPageLoader />}>
            <TooltipProvider delayDuration={300}>
              <ConfirmProvider>
                <RouterProvider router={router} />
                <AppToaster />
                {import.meta.env.DEV ? <DataToggle /> : null}
              </ConfirmProvider>
            </TooltipProvider>
          </OfflineProvider>
        </ConvexAuthProvider>
      </MotionConfig>
    </LazyMotion>
  </StrictMode>,
);
