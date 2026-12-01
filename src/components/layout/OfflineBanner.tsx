import { CloudUpload, WifiOff } from "lucide-react";
import { useState } from "react";
import { Collapse } from "@/components/common/Misc";
import { useOfflineStatus } from "@/offline/context";
import { pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * One line above the page: tells the user they're offline (and that their
 * changes are safe on this device), or that queued changes are syncing.
 * It slides the page down and back (Collapse) rather than jumping it. The live region stays
 * mounted around the Collapse, which unmounts its content, so the banner arriving is announced.
 */
export function OfflineBanner() {
  const s = useOfflineStatus();
  const offline = s.offline;
  // Latched from going offline until the queue is empty again: the sync that follows a reconnect is still spoken.
  // A queue already there on mount counts as that sync: after an offline launch, RequireAuth remounts the shell on reconnect.
  const [latched, setLatched] = useState(offline || s.pending > 0);
  const spoken = offline || (latched && s.pending > 0);
  if (spoken !== latched) setLatched(spoken);
  return (
    <div role="status" aria-live="polite">
      <Collapse open={offline || s.pending > 0}>
        <div
          data-testid="offline-banner"
          // Not spoken for a save made online, where the syncing line only shows for a moment.
          aria-hidden={spoken ? undefined : true}
          className={cn(
            "mb-4 flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-footnote",
            offline ? "bg-warning-soft text-warning-ink" : "bg-brand-soft text-brand-ink",
          )}
        >
          {offline ? <WifiOff className="size-4 shrink-0" /> : <CloudUpload className="size-4 shrink-0 animate-pulse" />}
          <span className="min-w-0 flex-1">
            {offline ? (
              <>
                <span className="font-medium">You’re offline.</span> Changes are saved on this device and will sync when you’re back online.
                {s.pending > 0 ? <span className="opacity-80"> {pluralize(s.pending, "change")} waiting.</span> : null}
              </>
            ) : (
              <>
                <span className="font-medium">Syncing</span> {pluralize(s.pending, "change")}…
              </>
            )}
          </span>
        </div>
      </Collapse>
    </div>
  );
}
