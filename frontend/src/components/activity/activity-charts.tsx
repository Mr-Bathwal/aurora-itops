// =====================================================================================
// FILE: src/components/activity/activity-charts.tsx  -  TWO RECHARTS CHARTS: "Top agent performers"
// (bar) and "Outcome breakdown" (donut)
// =====================================================================================
// KEYWORDS: Recharts (declarative SVG charts: ResponsiveContainer, BarChart, PieChart, Cell,
// Tooltip), useMemo for derived chart data, framer-motion useInView(once) so the chart mounts and
// ANIMATES only when scrolled into view,
//           custom Tooltip component, empty state, color-coded data (fill per datum).
// 'use client': Recharts and useInView need the browser.
"use client";

// useMemo caches computed chart data; useRef gets the wrapper element for the in-view check.
import { useMemo, useRef } from "react";
// framer-motion's useInView: returns true once the referenced element is on screen.
import { useInView } from "framer-motion";
// Recharts building blocks. WHY Recharts (cross-Q): declarative React components over SVG,
// responsive out of the box, good enough for dashboards without hand-writing D3.
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from "recharts";
// Store lookups: display names and accent colours per agent.
import { AGENT_LABELS, AGENT_COLOR, type ActivityEntry, type AgentKey } from "@/lib/activity-store";

// Fixed severity -> colour / label tables (`as const` keeps the exact keys).
const SEVERITY_COLOR = { ok: "#34f5c5", warn: "#ffc56b", crit: "#ff6b81" } as const;
const SEVERITY_LABEL = { ok: "Healthy", warn: "Advisory", crit: "Critical" } as const;

// ChartTooltip: custom hover tooltip. Recharts passes `active` (hovering?) and `payload` (the
// hovered data).
function ChartTooltip({ active, payload }: { active?: boolean; payload?: Array<{ name: string; value: number }> }) {
  // Render nothing unless hovering over something.
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="panel-deep rounded-lg border px-3 py-2 text-[12px]">
      <span className="font-mono text-foreground">{item.name}</span>
      <span className="ml-2 text-muted-foreground">{item.value}</span>
    </div>
  );
}

// EmptyChart: friendly placeholder when there is no data.
function EmptyChart({ label }: { label: string }) {
  return <div className="flex h-full min-h-[140px] items-center justify-center text-[12.5px] text-faint">{label}</div>;
}

// Bar chart: runs per agent, ranked.
/** "Top Agent Performers" — ranked bar chart, draws itself once scrolled into view. */
export function AgentPerformersChart({ entries }: { entries: ActivityEntry[] }) {
  // ref on the wrapper so useInView can watch it.
  const ref = useRef<HTMLDivElement>(null);
  // once: true = flip to true the first time it is visible and stay true; margin '-60px' = wait
  // until it is 60px INSIDE the viewport. WHY (cross-Q): Recharts animates on mount, so mounting it
  // only when visible makes the draw-in animation actually be seen.
  const inView = useInView(ref, { once: true, margin: "-60px" });

  // byAgent: aggregate runs per agent (recomputed only when `entries` changes).
  const byAgent = useMemo(() => {
    // counts: { health: 3, log: 1, ... }.
    const counts: Record<string, number> = {};
    // Increment per entry (`?? 0` starts unseen keys at zero).
    for (const e of entries) counts[e.agentKey] = (counts[e.agentKey] ?? 0) + 1;
    // Convert to an array of objects Recharts understands: key, display name, count and the bar
    // colour; then sort highest first.
    return Object.entries(counts)
      .map(([key, count]) => ({ key, name: AGENT_LABELS[key as AgentKey], count, fill: AGENT_COLOR[key as AgentKey] }))
      .sort((a, b) => b.count - a.count);
  }, [entries]);

  // RENDER: wrapper + title + (empty state | chart).
  return (
    <div ref={ref} className="flex h-full flex-col">
      {/* Small uppercase title. */}
      <div className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-faint">Top agent performers</div>
      {/* Empty state vs chart (ternary). */}
      {byAgent.length === 0 ? (
        <EmptyChart label="No runs yet." />
      ) : (
        <div className="flex-1">
          {/* Mount the chart only after it scrolled into view. */}
          {inView && (
            <ResponsiveContainer width="100%" height="100%" minHeight={160}>
              {/* BarChart: `layout='vertical'` = horizontal bars (categories on the Y axis). */}
              {/* ResponsiveContainer (parent) makes it fill its box. */}
              <BarChart data={byAgent} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
                {/* Light dashed grid; only vertical lines (horizontal={false}). */}
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                {/* X axis hidden (type=number): the bar length plus tooltip is enough; */}
                {/* allowDecimals=false because run counts are whole numbers. */}
                <XAxis type="number" hide allowDecimals={false} />
                {/* Y axis shows the agent names (type=category, dataKey='name'). */}
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fill: "#969db4", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={100}
                />
                {/* Custom tooltip component + a faint hover highlight. */}
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                {/* The bars: dataKey='count' gives bar length; rounded right ends; built-in */}
                {/* 900 ms draw animation. */}
                <Bar dataKey="count" name="Runs" radius={[0, 6, 6, 0]} isAnimationActive animationDuration={900} animationEasing="ease-out">
                  {/* One <Cell> per bar to give each its own colour (an Agent's accent */}
                  {/* colour). */}
                  {byAgent.map((d) => (
                    <Cell key={d.key} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </div>
  );
}

// Donut chart: outcomes by severity.
/** "Outcome breakdown" — severity donut, draws itself once scrolled into view. */
export function OutcomeBreakdownChart({ entries }: { entries: ActivityEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });

  // bySeverity: counts of ok / warn / crit, keeping only non-zero ones.
  const bySeverity = useMemo(() => {
    const counts = { ok: 0, warn: 0, crit: 0 };
    // `counts[e.severity]++` increments the matching bucket.
    for (const e of entries) counts[e.severity]++;
    // Object.keys typed as the key union, then filter + map to chart objects (name, value, colour).
    return (Object.keys(counts) as Array<keyof typeof counts>)
      .filter((k) => counts[k] > 0)
      .map((k) => ({ key: k, name: SEVERITY_LABEL[k], value: counts[k], fill: SEVERITY_COLOR[k] }));
  }, [entries]);

  // RENDER: title, then (empty | [donut + legend]).
  return (
    <div ref={ref} className="flex h-full flex-col">
      {/* Title. */}
      <div className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-faint">Outcome breakdown</div>
      {/* Empty state vs donut + legend. */}
      {bySeverity.length === 0 ? (
        <EmptyChart label="No runs yet." />
      ) : (
        <div className="flex flex-1 items-center gap-3">
          {/* Left: the donut. */}
          <div className="h-full min-h-[140px] flex-1">
            {/* Mount lazily when visible (same reason as the bar chart). */}
            {inView && (
              <ResponsiveContainer width="100%" height="100%">
                {/* PieChart + Pie = donut when innerRadius > 0. */}
                <PieChart>
                  {/* Pie: data from bySeverity; innerRadius 42 / outerRadius 64 make the */}
                  {/* hole; paddingAngle adds a gap between slices only when there is more */}
                  {/* than one. */}
                  <Pie
                    data={bySeverity}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={42}
                    outerRadius={64}
                    paddingAngle={bySeverity.length > 1 ? 3 : 0}
                    stroke="none"
                    isAnimationActive
                    animationDuration={900}
                    animationEasing="ease-out"
                  >
                    {/* One <Cell> per slice to colour it. */}
                    {bySeverity.map((d) => (
                      <Cell key={d.key} fill={d.fill} />
                    ))}
                  </Pie>
                  {/* Same custom tooltip. */}
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          {/* Right: a manual legend (coloured dot, name, count) built with .map - simpler to */}
          {/* style than Recharts' built-in legend. */}
          <div className="flex shrink-0 flex-col gap-1.5">
            {bySeverity.map((d) => (
              <div key={d.key} className="flex items-center gap-1.5 text-[11.5px]">
                <span className="size-2 shrink-0 rounded-full" style={{ background: d.fill }} />
                <span className="text-muted-foreground">{d.name}</span>
                <span className="font-mono text-faint">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
