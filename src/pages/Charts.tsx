import { useQuery } from "@/lib/convex";
import { useReducedMotion } from "framer-motion";
import { BarChart3 } from "lucide-react";
import { useState, type CSSProperties, type TouchEvent } from "react";
import { useParams } from "react-router";
import { Bar, BarChart, CartesianGrid, Cell, Label, Pie, PieChart, XAxis, YAxis, usePlotArea, type MouseHandlerDataParam } from "recharts";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { categoryBySlug, CATEGORY_GROUPS } from "@convex/lib/categories";
import { currencyDecimals } from "@convex/lib/money";
import { CategoryIcon, EmptyState, PageHeader, RowSkeleton, Section } from "@/components/common/Misc";
import { Money } from "@/components/common/Money";
import { RollingNumber } from "@/components/common/RollingNumber";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Picker, PickerItem } from "@/components/ui/picker";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { monthLabel } from "@/lib/format";
import { useFormatMoney, useLastDefined } from "@/lib/hooks";
import { play } from "@/lib/sound";
import { GroupNav } from "./Group";

/** The theme's five chart hues (src/index.css, light and dark), cycled when there are more groups. */
const HUES = 5;
const hue = (i: number) => `var(--chart-${(i % HUES) + 1})`;

const monthConfig = { amount: { label: "Spent", color: "var(--chart-1)" } } satisfies ChartConfig;
const pieConfig = { amount: { label: "Amount" } } satisfies ChartConfig;
/** Safari scrolls a focused svg to what is drawn in it, not to its box: this rect makes the two the same, so a chart lands clear of the bars (index.css, scroll-margin). */
const focusBox = <rect width="100%" height="100%" fill="none" />;

/** Tooltip row: colour swatch, name, amount, optional share. */
function Row({ color, name, value, hint }: { color?: string; name?: string; value: string; hint?: string }) {
  return (
    <div className="flex w-full items-center gap-2">
      <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />
      <span className="text-muted-foreground">{name}</span>
      {hint ? <span className="text-muted-foreground">· {hint}</span> : null}
      <span className="tnum text-foreground ml-auto pl-3 font-medium">{value}</span>
    </div>
  );
}

// Building an Intl.NumberFormat is the expensive part; one per locale, kept.
const compactFormatters = new Map<string, Intl.NumberFormat>();
function compactFormatter(locale: string): Intl.NumberFormat {
  let f = compactFormatters.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
    compactFormatters.set(locale, f);
  }
  return f;
}

/** The band behind the lit bar. Ours while a bar is picked: recharts' own stops where the finger leaves the plot area. */
function Lane({ index, count }: { index: number; count: number }) {
  const plot = usePlotArea();
  if (!plot) return null;
  const width = plot.width / count;
  return <rect data-lane x={plot.x + index * width} y={plot.y} width={width} height={plot.height} className="fill-muted pointer-events-none" fillOpacity={0.5} />;
}

/**
 * Spending per month. Dragging or hovering across the bars rolls the headline figure to that
 * month (a quiet tick per bar crossed) and dims the others; moving the mouse off the chart returns
 * it to the latest month. On touch the picked month stays.
 */
function MonthBars({ data, currency }: { data: { key: string; label: string; value: number }[]; currency: string }) {
  const fmt = useFormatMoney();
  const reduce = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const decimals = currencyDecimals(currency);
  const locale = typeof navigator !== "undefined" ? navigator.language : "en-US";
  const compact = compactFormatter(locale);
  const rows = data.map((d) => ({ ...d, amount: d.value / 10 ** decimals }));
  const shown = active !== null && active < data.length ? active : data.length - 1;
  const pick = (i: number) => {
    if (Number.isNaN(i) || i === active) return;
    setActive(i);
    play("tick");
  };
  const hover = (state: MouseHandlerDataParam) => pick(state.activeTooltipIndex == null ? NaN : Number(state.activeTooltipIndex));
  // A finger is read by how far across it is, and nothing else: one that drifts below the bars or runs past the
  // first or last of them is still sliding, where recharts stops listening. A tap arrives as a mouse move.
  const slide = (e: TouchEvent<HTMLElement>) => {
    const plot = e.currentTarget.querySelector(".recharts-cartesian-grid")?.getBoundingClientRect();
    if (!plot?.width || !rows.length) return;
    const i = Math.floor(((e.touches[0].clientX - plot.left) / plot.width) * rows.length);
    pick(Math.max(0, Math.min(rows.length - 1, i)));
  };
  return (
    <div>
      {shown >= 0 ? (
        <div className="px-2 pb-1">
          <div className="text-text-muted text-xs font-medium">{monthLabel(data[shown].key)}</div>
          <RollingNumber value={fmt(data[shown].value, currency)} className="text-2xl font-semibold tracking-[-0.02em]" />
        </div>
      ) : null}
      <ChartContainer config={monthConfig} className="h-52 w-full touch-pan-y touch-pinch-zoom" onTouchMove={slide} onKeyDown={() => setActive(null)}>
        <BarChart
          accessibilityLayer
          data={rows}
          margin={{ top: 12, right: 8, left: 0, bottom: 0 }}
          barCategoryGap="28%"
          onMouseMove={hover}
          onMouseLeave={() => setActive(null)}
        >
          {focusBox}
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
          <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => compact.format(v)} />
          {active !== null && active < rows.length ? <Lane index={active} count={rows.length} /> : null}
          {/* The headline above is the readout; the tooltip only draws the band the arrow keys move. */}
          <ChartTooltip cursor={active === null ? { fillOpacity: 0.5 } : false} content={() => null} />
          {/* No pointer events: recharts swaps the bars for new elements when the lit one changes, and iOS keeps sending a
              finger's moves to the element it landed on. Falling through to the svg, which stays, a slide is heard to its end. */}
          <Bar pointerEvents="none" dataKey="amount" fill="var(--color-amount)" radius={[5, 5, 0, 0]} maxBarSize={36} isAnimationActive={!reduce} animationDuration={450} animationEasing="ease-out">
            {rows.map((r, i) => (
              <Cell key={r.key} fillOpacity={active === null || i === shown ? 1 : 0.4} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  );
}

function GroupDonut({ data, total, currency }: { data: { slug: string; name: string; value: number }[]; total: number; currency: string }) {
  const fmt = useFormatMoney();
  const reduce = useReducedMotion();
  return (
    <ChartContainer config={pieConfig} className="mx-auto aspect-square h-52 w-full max-w-52">
      <PieChart>
        {focusBox}
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel formatter={(_v, _n, item) => <Row color={item.payload?.fill} name={item.payload?.name} value={fmt(item.payload?.value ?? 0, currency)} hint={`${Math.round(((item.payload?.value ?? 0) / total) * 100)}%`} />} />} />
        {/* 12 o'clock, clockwise: the same order as the legend. On the bars' clock: recharts' own default is a 1.5s sweep after a 0.4s wait. Off the Tab order: the chart is one stop already, and the second one recharts puts on the ring handles no keys. */}
        <Pie data={data} dataKey="value" nameKey="name" startAngle={90} endAngle={-270} innerRadius={58} outerRadius={82} paddingAngle={data.length > 1 ? 2 : 0} cornerRadius={3} minAngle={3} strokeWidth={0} rootTabIndex={-1} isAnimationActive={!reduce} animationBegin={0} animationDuration={450} animationEasing="ease-out">
          {data.map((d, i) => (
            <Cell key={d.slug} fill={hue(i)} />
          ))}
          <Label
            content={({ viewBox }) => {
              if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox)) return null;
              const cx = Number(viewBox.cx);
              const cy = Number(viewBox.cy);
              return (
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                  <tspan x={cx} y={cy - 9} className="fill-muted-foreground text-caption">Total</tspan>
                  <tspan x={cx} y={cy + 11} className="fill-foreground text-subhead font-semibold">{fmt(total, currency)}</tspan>
                </text>
              );
            }}
          />
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}

export function ChartsPage() {
  const { id } = useParams();
  const groupId = id ? (id as Id<"groups">) : undefined;
  const [mode, setMode] = useState<"mine" | "group">(groupId ? "group" : "mine");
  const [months, setMonths] = useState(6);
  const group = useQuery(api.groups.get, groupId ? { groupId } : "skip");
  // Changing the period or mode keeps the current charts up until the new numbers arrive.
  const data = useLastDefined(useQuery(api.insights.charts, { groupId, mode, months, tzOffset: new Date().getTimezoneOffset() }));
  const [currency, setCurrency] = useState<string | null>(null);
  const fmt = useFormatMoney();

  const currencies = data ? Object.keys(data.series).sort((a, b) => data.series[b].count - data.series[a].count) : [];
  const cur = currency && currencies.includes(currency) ? currency : currencies[0];
  const s = cur && data ? data.series[cur] : null;

  const byMonth = data && s ? data.monthKeys.map((k) => ({ key: k, label: monthLabel(k).slice(0, 3), value: s.byMonth[k] ?? 0 })) : [];
  const byCategory = s
    ? Object.entries(s.byCategory)
        .map(([slug, v]) => ({ slug, name: categoryBySlug(slug).name, parent: categoryBySlug(slug).parent, value: v }))
        .sort((a, b) => b.value - a.value)
    : [];
  const byParent = CATEGORY_GROUPS.map((g) => ({ slug: g.slug, name: g.name, value: byCategory.filter((c) => c.parent === g.slug).reduce((a, c) => a + c.value, 0) })).filter((g) => g.value > 0).sort((a, b) => b.value - a.value);
  // a category takes its parent group's hue, so the table matches the donut
  const parentHue = new Map(byParent.map((g, i) => [g.slug, hue(i)]));
  const total = s?.total ?? 0;

  return (
    <div className="max-w-3xl">
      <PageHeader
        back={groupId ? { to: "/dashboard", label: "Home" } : { to: "/account", label: "More" }}
        title={group ? `${group.name}: charts` : "Spending charts"}
        subtitle={mode === "mine" ? "Your share of expenses, by month and by category." : "Everything the group spent, by month and by category."}
        actions={
          <>
            {groupId ? (
              <Tabs value={mode} onValueChange={(v) => setMode(v as "mine" | "group")}>
                {/* As tall as the period picker beside it on phones (44px), a full-size touch target. */}
                <TabsList className="h-11! sm:h-9!">
                  <TabsTrigger value="group" className="px-3">Group</TabsTrigger>
                  <TabsTrigger value="mine" className="px-3">My share</TabsTrigger>
                </TabsList>
              </Tabs>
            ) : null}
            <Picker value={String(months)} onValueChange={(v) => setMonths(Number(v))} aria-label="Period" className="w-32">
              <PickerItem value="3">3 months</PickerItem>
              <PickerItem value="6">6 months</PickerItem>
              <PickerItem value="12">12 months</PickerItem>
              <PickerItem value="24">24 months</PickerItem>
            </Picker>
            {currencies.length > 1 ? (
              <Picker value={cur} onValueChange={setCurrency} aria-label="Currency" className="w-24">
                {currencies.map((c) => (
                  <PickerItem key={c} value={c}>
                    {c}
                  </PickerItem>
                ))}
              </Picker>
            ) : null}
          </>
        }
      />
      {groupId ? <GroupNav groupId={groupId} current="charts" /> : null}
      {data === undefined ? (
        <RowSkeleton />
      ) : !s ? (
        <EmptyState icon={BarChart3} title="Nothing to chart yet" description="Expenses in this period will show up here, by month and by category." />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {/* The period of the figures on screen, not of the picker: while another period loads, the last result is still showing. */}
            <Stat label={`Total (${data.monthKeys.length} months)`} value={fmt(total, cur!)} />
            <Stat label="Per month" value={fmt(Math.round(total / data.monthKeys.length), cur!)} />
            <Stat label="Expenses" value={String(s.count)} />
          </div>

          <Section title="By month">
            <figure className="p-4 pl-2">
              <MonthBars data={byMonth} currency={cur!} />
              <figcaption className="sr-only">{byMonth.map((m) => `${monthLabel(m.key)}: ${fmt(m.value, cur!)}`).join("; ")}</figcaption>
            </figure>
          </Section>

          <Section title="By category">
            <div className="grid grid-cols-1 items-center gap-4 p-4 sm:grid-cols-[auto_1fr]">
              <GroupDonut data={byParent} total={total} currency={cur!} />
              <ul className="space-y-1.5 text-sm" aria-label="Share of spending by category group">
                {byParent.map((g) => (
                  <li key={g.slug} className="flex items-center gap-2.5">
                    <span className="inline-block size-2.5 shrink-0 rounded-[3px]" style={{ background: parentHue.get(g.slug) }} />
                    <span className="min-w-0 flex-1 truncate">{g.name}</span>
                    <Money minor={g.value} currency={cur!} className="text-text-muted" />
                    <span className="tnum w-10 text-right font-medium">{Math.round((g.value / total) * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
            {/* On a narrow phone with long amounts the table scrolls inside the card instead of widening the page. */}
            <div className="overflow-x-auto">
            <table className="w-full border-t text-sm">
              <thead className="sr-only">
                <tr>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {byCategory.map((c, i) => (
                  <tr key={c.slug}>
                    <td className="flex items-center gap-2.5 px-4 py-2">
                      <CategoryIcon slug={c.slug} size="sm" />
                      <span>{c.name}</span>
                    </td>
                    <td className="tnum px-4 py-2 text-right">
                      <Money minor={c.value} currency={cur!} />
                    </td>
                    <td className="w-40 px-4 py-2">
                      <div className="bg-surface-2 h-1.5 w-full overflow-hidden rounded-full">
                        <div className="bar-grow h-full rounded-full" style={{ width: `${(c.value / total) * 100}%`, background: parentHue.get(c.parent), "--i": i } as CSSProperties} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-3">
      <div className="text-text-muted text-xs font-medium">{label}</div>
      <div className="tnum mt-0.5 text-lg font-semibold whitespace-nowrap">{value}</div>
    </div>
  );
}
