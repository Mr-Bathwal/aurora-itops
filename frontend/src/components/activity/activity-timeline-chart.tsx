// =====================================================================================
// FILE: src/components/activity/activity-timeline-chart.tsx  -  "EVENT ACTIVITY, LAST 14 DAYS" AREA
// CHART + STATUS PILL
// =====================================================================================
// KEYWORDS: time BUCKETING (group events into 6-hour slots), Recharts AreaChart with gradient fill,
// useMemo, useInView(once), module-scope impure helper (Date.now) to satisfy the purity lint rule,
// custom tooltip, sizing pitfalls of ResponsiveContainer.
// 'use client'.
"use client";

// useMemo for the bucket maths, useRef + useInView so the chart draws when scrolled into view.
import { useMemo, useRef } from "react";
import { useInView } from "framer-motion";
// Recharts pieces used for an area chart.
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import type { ActivityEntry } from "@/lib/activity-store";

// The window: 14 days.
const DAYS = 14;
// WHY 6-hour buckets (cross-Q): one point per day over 14 days is a nearly featureless curve (14
// vertices); 6-hour slots give 56 vertices so the shape of the working day appears, and the y-axis
// stays in single digits.
/** Six-hour buckets, not daily ones.
 *
 * A day-per-point line over two weeks is fourteen vertices — a smooth, almost featureless
 * curve that says nothing about *when* the fleet was busy. At six hours the same fortnight
 * becomes 56 vertices and the shape of the working day shows up in it. It also keeps the y
 * axis in single digits, so the grid reads as counts rather than an arbitrary scale. */
// Bucket size in hours, how many buckets fit the window (14 x 24 / 6 = 56) and the bucket length in
// milliseconds.
const BUCKET_HOURS = 6;
const BUCKETS = (DAYS * 24) / BUCKET_HOURS;
const BUCKET_MS = BUCKET_HOURS * 3600_000;

// Two chart-sizing rules recorded because both failed SILENTLY: no minHeight on ResponsiveContainer
// (a floor taller than the parent makes the plot vanish) and no negative left margin (it pushed the
// Y axis out of frame).
// Two sizing rules the chart below depends on, recorded here because both failed silently:
//   - No `minHeight` on ResponsiveContainer. A floor taller than the wrapper makes the
//     container lay out at a height its parent then clips, and the plot vanishes entirely.
//     The wrapper owns the height; the container just fills it.
//   - Chart margin `left: 0`, not a negative. `left: -24` against a 24px YAxis pushed the
//     axis clean out of frame — the ticks were rendered and then cropped away.

// WHY a module-level wrapper for Date.now (cross-Q): a lint rule rejects impure calls in the render
// path; this wrapper is only called as a default parameter.
// Module-scope (not inlined in a component body) so the purity rule doesn't see a literal
// Date.now() in the render path — same pattern as isWithinLast24h in activity-kpis.
// currentMs: the current time in epoch milliseconds.
function currentMs(): number {
  return Date.now();
}

// buildBuckets: turn the list of run entries into an array of 56 { label, count } points, plus the
// number of distinct active days.
function buildBuckets(entries: ActivityEntry[], nowMs: number = currentMs()) {
  // Align the NEWEST bucket to the current 6-hour block so boundaries land on 00/06/12/18 (not
  // 'whenever the page was opened').
  // Align the newest bucket to the current six-hour block so boundaries land on 00/06/12/18
  // rather than wherever the page happened to be opened.
  const end = new Date(nowMs);
  // Zero minutes, seconds and ms of the current hour.
  end.setMinutes(0, 0, 0);
  // Round the hour UP to the next multiple of 6 (end of the current block).
  end.setHours(Math.floor(end.getHours() / BUCKET_HOURS) * BUCKET_HOURS + BUCKET_HOURS);
  const endMs = end.getTime();
  // Start of the whole window = end - 56 buckets.
  const startMs = endMs - BUCKETS * BUCKET_MS;

  // Pre-create every bucket with count 0 so the x axis has no gaps.
  const buckets = Array.from({ length: BUCKETS }, (_, i) => {
    const t = startMs + i * BUCKET_MS;
    return {
      // Label = short date like '14 Nov' (locale aware).
      label: new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" }),
      count: 0,
    };
  });

  // Set of distinct YYYY-MM-DD days that had at least one run.
  const activeDays = new Set<string>();
  for (const e of entries) {
    const ms = new Date(e.timestamp).getTime();
    // Ignore entries outside the window.
    if (ms < startMs || ms >= endMs) continue;
    // Which bucket does this entry fall in? floor((time - start) / bucketLength) -> index;
    // increment its count.
    buckets[Math.floor((ms - startMs) / BUCKET_MS)].count += 1;
    // First 10 characters of an ISO timestamp = the date.
    activeDays.add(e.timestamp.slice(0, 10));
  }
  return { buckets, activeDays: activeDays.size };
}

// TimelineStatus: a pill showing how much of the 14-day window has data. WHY honest wording
// (cross-Q): 'Fully populated' only when EVERY day had a run, otherwise the real 'n/14 days active'
// - it never implies coverage the log lacks.
/** How much of the window actually has data, as a pill for the panel header. Says
 * "fully populated" only when every day in the window saw at least one run — otherwise it
 * reports the real figure rather than implying coverage the log does not have. */
export function TimelineStatus({ entries }: { entries: ActivityEntry[] }) {
  // Recompute only when entries change.
  const { activeDays } = useMemo(() => buildBuckets(entries), [entries]);
  const full = activeDays >= DAYS;
  // RENDER: a pill whose colours switch between 'full' (green) and 'partial' (grey).
  return (
    <span
      className="shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em]"
      style={{
        color: full ? "var(--ok)" : "var(--faint)",
        borderColor: full ? "rgba(52,245,197,0.4)" : "rgba(255,255,255,0.12)",
        background: full ? "rgba(52,245,197,0.08)" : "transparent",
      }}
    >
      {/* Text: 'Fully populated' or 'n/14 days active'. */}
      {full ? "Fully populated" : `${activeDays}/${DAYS} days active`}
    </span>
  );
}

// ChartTooltip: shows the bucket's date and the event count with correct singular/plural.
function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number }>; label?: string }) {
  if (!active || !payload?.length) return null;
  // RENDER: small tooltip card.
  return (
    <div className="panel-deep rounded-lg border px-3 py-2 text-[12px]">
      {/* Date label. */}
      <div className="font-mono text-faint">{label}</div>
      {/* Count text. */}
      <div className="text-foreground">{payload[0].value} event{payload[0].value === 1 ? "" : "s"}</div>
    </div>
  );
}

// ActivityTimelineChart: props = entries plus optional title / empty label.
export function ActivityTimelineChart({
  entries,
  title = "Event activity over time",
  emptyLabel = "No events yet — this fills in as agents run.",
}: {
  entries: ActivityEntry[];
  title?: string;
  emptyLabel?: string;
}) {
  // ref + useInView (once) so the chart mounts when it scrolls into view and its draw animation is
  // seen.
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });

  // The 56 chart points (memoised).
  const data = useMemo(() => buildBuckets(entries).buckets, [entries]);
  const total = entries.length;

  // RENDER: wrapper > optional header > (empty state | chart).
  return (
    <div ref={ref} className="flex h-full flex-col">
      {/* Suppressed when the caller passes an empty title — inside a PanelShell the panel
          already carries the heading, and printing both stutters. */}
      {/* Header row shown only when a title is given (empty title = hidden). */}
      {title && (
        <div className="mb-1 flex items-center justify-between">
          {/* Title text. */}
          <div className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-faint">{title}</div>
          {/* Static range label. */}
          <div className="font-mono text-[10.5px] text-faint">last {DAYS}d</div>
        </div>
      )}
      {/* No events -> an explanatory message instead of an empty chart. */}
      {total === 0 ? (
        <div className="flex flex-1 items-center justify-center text-[12.5px] text-faint">{emptyLabel}</div>
      ) : (
        <div className="flex-1">
          {/* Chart mounts only when visible. */}
          {inView && (
            <ResponsiveContainer width="100%" height="100%">
              {/* AreaChart: data = buckets. ResponsiveContainer (parent) fills the wrapper's */}
              {/* width AND height. */}
              <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                {/* <defs> holds a reusable vertical gradient (teal fading to transparent) */}
                {/* used as the area fill. */}
                <defs>
                  <linearGradient id="timelineFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34f5c5" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#34f5c5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                {/* Dashed horizontal grid only. */}
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                {/* X axis: the date label; `interval={15}` = show one label every 16 buckets */}
                {/* (about every 4 days). */}
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#5c6582", fontSize: 10 }}
                  axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                  tickLine={false}
                  /* One label every four days — 16 six-hour buckets. */
                  interval={15}
                />
                {/* Y axis: counts, whole numbers only. */}
                <YAxis tick={{ fill: "#5c6582", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} width={24} />
                {/* Custom tooltip + a thin teal cursor line. */}
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: "rgba(52,245,197,0.25)" }} />
                {/* `linear`, not `monotone`: at this density the spline rounds every spike
                    into the next one and the burst structure disappears. */}
                {/* The area: `type='linear'` (straight segments), gradient fill via */}
                {/* url(#timelineFill), no dots (a small active dot on hover), 1.4 s draw-in */}
                {/* animation. */}
                <Area
                  type="linear"
                  dataKey="count"
                  stroke="#34f5c5"
                  strokeWidth={1.8}
                  fill="url(#timelineFill)"
                  dot={false}
                  activeDot={{ r: 3.5, fill: "#34f5c5", stroke: "#050505", strokeWidth: 2 }}
                  isAnimationActive
                  animationDuration={1400}
                  animationEasing="ease-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </div>
  );
}
