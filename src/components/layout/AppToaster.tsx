import { useSyncExternalStore } from "react";
import { Toaster } from "sonner";

const root = document.documentElement;
const watchRootClass = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
};

/**
 * The app's toasts, drawn in the page's scheme: the `dark` class on <html> (index.html sets it before
 * the first paint, lib/theme.ts after). sonner's own "system" follows the device, not the mode chosen
 * on the Style page.
 */
export function AppToaster() {
  const dark = useSyncExternalStore(watchRootClass, () => root.classList.contains("dark"));
  return (
    <Toaster
      theme={dark ? "dark" : "light"}
      position="bottom-center"
      richColors
      closeButton
      // Above the tab bar and the home indicator wherever the tab bar shows. sonner's mobileOffset stops at 600px, the
      // tab bar at lg; --tabbar-h is 0 from there (index.css), which leaves sonner's own 24px.
      offset={{ bottom: "calc(var(--tabbar-h) + 24px)" }}
      mobileOffset={{ bottom: "calc(var(--tabbar-h) + 1rem)" }}
    />
  );
}
