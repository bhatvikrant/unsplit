import { dataMode, type DataMode } from "@/offline/worstCase";
import { cn } from "@/lib/utils";

const MODES: [DataMode, string][] = [
  ["demo", "Demo data"],
  ["worst", "Worst case"],
  ["empty", "Empty"],
];

/** Dev only (break-ui): switches every query between the real data and the worst case (src/offline/worstCase.ts). */
export function DataToggle() {
  const current = dataMode();
  const pick = (m: DataMode) => {
    const url = new URL(location.href);
    url.searchParams.set("data", m);
    location.replace(url);
  };
  return (
    <div className="bg-surface-3 fixed bottom-[calc(var(--tabbar-h)+8px)] left-1/2 z-50 flex -translate-x-1/2 gap-0.5 rounded-full p-0.5 font-[system-ui] text-xs whitespace-nowrap shadow-pop">
      {MODES.map(([m, label]) => (
        <button key={m} type="button" onClick={() => pick(m)} aria-pressed={m === current} className={cn("text-text-muted rounded-full px-3 py-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring", m === current && "bg-surface text-text")}>
          {label}
        </button>
      ))}
    </div>
  );
}
