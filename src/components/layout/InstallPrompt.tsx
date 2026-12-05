import { EllipsisVertical, Share, SquarePlus, X, type LucideIcon } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { useLocation } from "react-router";
import { Collapse } from "@/components/common/Misc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/responsive-dialog";
import { useInstall, useInstallNudge } from "@/lib/install";
import { Logo } from "./Logo";

function Step({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="bg-surface-2 flex size-10 shrink-0 items-center justify-center rounded-lg">
        <Icon className="text-text-muted size-5" aria-hidden="true" />
      </span>
      <span className="text-text text-sm">{children}</span>
    </li>
  );
}

/** Where there is no install API: the steps. On iOS (the default) through the Share menu, elsewhere through the browser's own menu. */
export function AddToHomeScreenDialog({ open, onOpenChange, ios = true }: { open: boolean; onOpenChange: (open: boolean) => void; ios?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm" size="fit" cancelLabel="Close">
        <DialogHeader>
          <DialogTitle>Install UnSplit</DialogTitle>
          <DialogDescription>It then opens from your home screen like any other app, and works without a connection.</DialogDescription>
        </DialogHeader>
        {ios ? (
          <>
            <ol className="mt-2 space-y-4">
              <Step icon={Share}>
                Tap <b>Share</b> in the browser’s toolbar.
              </Step>
              <Step icon={SquarePlus}>
                Scroll down and choose <b>Add to Home Screen</b>, then tap <b>Add</b>.
              </Step>
            </ol>
            <p className="text-text-faint mt-2 text-xs">On iPhone and iPad this works in Safari, and in Chrome or Edge on iOS 16.4 and later.</p>
          </>
        ) : (
          <ol className="mt-2 space-y-4">
            <Step icon={EllipsisVertical}>Open your browser’s menu.</Step>
            <Step icon={SquarePlus}>
              Choose <b>Install app</b> or <b>Add to Home screen</b>.
            </Step>
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Opens the browser's install dialog, or the iOS steps where there is none. Renders nothing elsewhere. */
export function InstallButton({ children = "Install", ...props }: Omit<ComponentProps<typeof Button>, "onClick">) {
  const { canPrompt, manual, install } = useInstall();
  const [help, setHelp] = useState(false);
  if (!canPrompt && !manual) return null;
  return (
    <>
      <Button {...props} onClick={() => (canPrompt ? void install() : setHelp(true))}>
        {children}
      </Button>
      {manual ? <AddToHomeScreenDialog open={help} onOpenChange={setHelp} /> : null}
    </>
  );
}

/**
 * One-line nudge above the page on phones that have not installed the app yet. Chrome's install event can land
 * after the page has painted: the banner then waits for the next page instead of pushing this one down under the
 * reader's thumb. Keyed by page, it arrives already open with that page; only waving it away animates (Collapse).
 */
export function InstallBanner() {
  const { installed, canPrompt, manual } = useInstall();
  const [dismissed, dismiss] = useInstallNudge();
  const { pathname } = useLocation();
  const available = !installed && !dismissed && (canPrompt || manual);
  // The page that was on screen while there was nothing to offer.
  const [heldOn, setHeldOn] = useState(available ? null : pathname);
  if (!available && heldOn !== pathname) setHeldOn(pathname);
  return (
    <Collapse key={pathname} open={available && heldOn !== pathname}>
      <div className="card mb-4 flex items-center gap-3 p-3 lg:hidden" data-testid="install-banner">
        <Logo wordmark={false} size={36} />
        <div className="min-w-0 flex-1">
          <div className="text-text text-sm font-medium">Get the app</div>
          <div className="text-text-muted text-xs">Add UnSplit to your home screen. Full screen, works offline.</div>
        </div>
        <InstallButton size="sm" />
        <Button variant="ghost" size="icon" aria-label="Not now" onClick={dismiss}>
          <X />
        </Button>
      </div>
    </Collapse>
  );
}
