import { cn } from "@/lib/utils";
import { SettledBell } from "./SettledBell";
import { useFormatMoney } from "@/lib/hooks";

type Tone = "auto" | "neutral" | "positive" | "negative" | "muted";

export function Money({
  minor,
  currency,
  tone = "neutral",
  className,
  signDisplay,
  abs,
}: {
  minor: number;
  currency: string;
  tone?: Tone;
  className?: string;
  signDisplay?: "auto" | "never" | "always" | "exceptZero";
  abs?: boolean;
}) {
  const fmt = useFormatMoney();
  const value = abs ? Math.abs(minor) : minor;
  const t: Tone = tone === "auto" ? (minor > 0 ? "positive" : minor < 0 ? "negative" : "muted") : tone;
  return (
    <span
      className={cn(
        // One piece: the page lets long words break (index.css), and a number must not.
        "tnum whitespace-nowrap",
        t === "positive" && "text-owed",
        t === "negative" && "text-owe",
        t === "muted" && "text-text-muted",
        className,
      )}
    >
      {fmt(value, currency, { signDisplay })}
    </span>
  );
}

/**
 * Multi-currency balance line. Positive = owed to you, negative = you owe.
 * Shows "settled up" when everything is zero.
 */
export function BalanceSummary({
  balances,
  subjectName,
  className,
  compact,
}: {
  balances: Record<string, number>;
  /** "you" (default) or a third person's name for "X owes you". */
  subjectName?: string;
  className?: string;
  /** No words, a signed amount instead ("+$42.00" is owed, "−$96.00" owes): the direction never rests on colour alone. */
  compact?: boolean;
}) {
  const entries = Object.entries(balances).filter(([, v]) => v !== 0);
  if (entries.length === 0) {
    return (
      <span className={cn("text-text-faint inline-flex items-center gap-1.5 text-sm", className)}>
        {compact ? null : <SettledBell className="text-brand" />}
        settled up
      </span>
    );
  }
  const who = subjectName ?? "you";
  return (
    <span className={cn("inline-flex flex-col items-end gap-0.5 text-sm", className)}>
      {entries.map(([currency, amount]) => (
        // The words may wrap (a long name); Money keeps the amount in one piece.
        <span key={currency} className={amount > 0 ? "text-owed" : "text-owe"}>
          {!compact && (
            <span className="text-text-muted">
              {amount > 0 ? (subjectName ? `${who} owes you` : "you are owed") : subjectName ? `you owe ${who}` : "you owe"}{" "}
            </span>
          )}
          <Money minor={amount} currency={currency} abs={!compact} signDisplay={compact ? "always" : undefined} className="font-medium" />
        </span>
      ))}
    </span>
  );
}

/**
 * Compact signed balance for list rows and the sidebar: "+$42.00" in green,
 * "−$96.00" in terracotta, "settled" when zero. `plain` drops the pill
 * background for denser lists.
 */
export function BalanceChip({ balances, className, plain }: { balances: Record<string, number>; className?: string; plain?: boolean }) {
  const entries = Object.entries(balances).filter(([, v]) => v !== 0);
  if (entries.length === 0) {
    return <span className={cn("text-text-faint text-label font-medium", !plain && "bg-surface-2 rounded-full px-2 py-0.5", className)}>settled</span>;
  }
  return (
    <span className={cn("inline-flex flex-col items-end gap-0.5", className)}>
      {entries.map(([currency, amount]) => (
        <span
          key={currency}
          className={cn(
            "tnum text-[12px] leading-4 font-semibold whitespace-nowrap",
            amount > 0 ? "text-owed" : "text-owe",
            !plain && "rounded-full px-2 py-0.5",
            !plain && (amount > 0 ? "bg-owed-soft" : "bg-owe-soft"),
          )}
        >
          <Money minor={amount} currency={currency} signDisplay="always" />
        </span>
      ))}
    </span>
  );
}
