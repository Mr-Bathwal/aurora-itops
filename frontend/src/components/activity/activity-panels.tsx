// =====================================================================================
// FILE: src/components/activity/activity-panels.tsx  -  THE DASHBOARD PANELS: PanelShell (card),
// OperationalRhythms (bars by hour), OutcomeBreakdown (SVG ring), ActivityTiles (4 KPIs)
// =====================================================================================
// KEYWORDS: reusable layout component with slots (title / sub / icon / action / children), glass-
// morphism (translucent bg + backdrop blur + gradient washes), data derived from the store (no
// invented numbers), HAND-DRAWN SVG DONUT
//           (stroke-dasharray / stroke-dashoffset on circles), CSS-height bar chart driven by
// inView, useCountUp, named Tailwind groups (group/panel).
// 'use client': animation hooks + in-view detection.
"use client";

// useRef + framer-motion useInView: the bars grow only after the panel scrolls into view.
import { useRef } from "react";
import { useInView } from "framer-motion";
// Lucide icons for panel headers and tiles.
import {
  Activity,
  AlertTriangle,
  CircleAlert,
  Clock,
  Layers,
  ShieldCheck,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
// useCountUp animates the tile numbers from 0.
import { useCountUp } from "@/hooks/use-count-up";
// Entry type + agent label lookup.
import { AGENT_LABELS, type ActivityEntry } from "@/lib/activity-store";

// WHY 'no invented figures' (cross-Q): this is the page whose claim is that the record is
// trustworthy, so empty panels say 'nothing yet' instead of animating a plausible-looking shape.
/** The panels that make up the audit dashboard.
 *
 * Everything here is derived from the entries the store actually holds — no invented
 * figures. Where a panel has nothing to show yet it says so, rather than animating a
 * plausible-looking shape: this is the page whose entire claim is that the record is
 * trustworthy, so a chart that makes numbers up would undercut the one thing it is for.
 */

// Six 3-hour windows of the working day, as [from, to) hours of the local clock.
const HOUR_BUCKETS = [
  { label: "6 AM", from: 5, to: 8 },
  { label: "9 AM", from: 8, to: 11 },
  { label: "12 PM", from: 11, to: 14 },
  { label: "3 PM", from: 14, to: 17 },
  { label: "6 PM", from: 17, to: 20 },
  { label: "9 PM", from: 20, to: 23 },
];

// PanelShell: the reusable glass card. SLOTS: `title`, `sub`, an optional `icon` OR an `action`
// node (e.g. a status pill), and `children` for the body.
export function PanelShell({
  title,
  sub,
  // `icon: Icon` renames the prop so it can be rendered as <Icon />.
  icon: Icon,
  action,
  children,
  className = "",
}: {
  title: string;
  sub?: string;
  // `typeof Activity` = 'the same type as a Lucide icon component'.
  icon?: typeof Activity;
  /** Rendered where the icon would sit. For panels that carry a status pill instead. */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  // RENDER: <section> glass card: two decorative gradient washes (one always on, one revealed on
  // hover) + header + body.
  return (
    /* Glass, and it reacts. Sitting directly on the field these have to read as panes of
       something laid over the sky — hence the heavy blur and the low-alpha fill — and they
       lift slightly under the cursor so the dashboard answers when you move across it. */
    // `group/panel` makes this a NAMED group so descendants can use `group-hover/panel:` utilities;
    // `overflow-hidden` + rounded corners clip the washes.
    <section
      className={`group/panel relative overflow-hidden rounded-[20px] border border-white/10 bg-[rgba(10,14,22,0.6)] p-5 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.9)] backdrop-blur-2xl transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-[rgba(52,245,197,0.4)] hover:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.95),0_0_34px_-14px_rgba(52,245,197,0.5)] ${className}`}
    >
      {/* A standing wash of mint along the top edge — the panels in the reference are lit
          from above rather than being flat plates, and this is what carries that. */}
      {/* Standing wash: a radial mint gradient along the top edge (aria-hidden decoration, */}
      {/* pointer-events-none so it never blocks clicks). */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[120px]"
        style={{
          background:
            "radial-gradient(120% 100% at 18% 0%, rgba(52,245,197,0.13), transparent 62%), radial-gradient(90% 100% at 88% 0%, rgba(52,245,197,0.07), transparent 66%)",
        }}
      />
      {/* And a brighter one that only shows on hover, so the glass catches light as you pass. */}
      {/* Hover wash: invisible (opacity-0) until the panel is hovered, then fades in */}
      {/* (transition-opacity). */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/panel:opacity-100"
        style={{
          background: "radial-gradient(70% 50% at 22% 0%, rgba(52,245,197,0.14), transparent 70%)",
        }}
      />
      {/* `relative` on both: the washes above are positioned, and in a shared stacking context
          positioned elements paint over static ones — without this they sit on top of the
          panel's own text. */}
      {/* Header: `relative` so it paints ABOVE the absolutely-positioned washes (positioned */}
      {/* elements stack over static ones). */}
      <div className="relative mb-4 flex items-start justify-between gap-3">
        {/* Title block. */}
        <div>
          <h2 className="font-heading text-[16px] font-semibold tracking-tight text-foreground">{title}</h2>
          {sub && <p className="mt-0.5 text-[12px] text-faint">{sub}</p>}
        </div>
        {/* Slot: a custom action (e.g. the TimelineStatus pill) replaces the icon. */}
        {action}
        {/* No action given but an icon given -> show the icon in a small rounded square. */}
        {!action && Icon && (
          <span className="grid size-8 shrink-0 place-items-center rounded-[8px] border border-white/10 bg-white/[0.04]">
            <Icon className="text-brand-2" size={15} />
          </span>
        )}
      </div>
      {/* Body slot: whatever the page passes as children. */}
      <div className="relative">{children}</div>
    </section>
  );
}

// OperationalRhythms: bars showing WHEN runs happen across the day.
/** When runs actually happen, bucketed across the working day. */
export function OperationalRhythms({ entries }: { entries: ActivityEntry[] }) {
  // ref to the bar row, so useInView can tell when it is visible.
  const ref = useRef<HTMLDivElement>(null);
  // once: true - bars animate in the first time only.
  const inView = useInView(ref, { once: true, margin: "-60px" });

  // For each time window count the runs whose local hour falls inside [from, to).
  const counts = HOUR_BUCKETS.map((b) => {
    const n = entries.filter((e) => {
      // `getHours()` = local hour 0-23 of the run.
      const h = new Date(e.timestamp).getHours();
      return h >= b.from && h < b.to;
    }).length;
    // Keep the bucket's label/range and add the count `n`.
    return { ...b, n };
  });
  // Tallest bar = the denominator for bar heights (`Math.max(1, ...)` avoids dividing by zero).
  const max = Math.max(1, ...counts.map((c) => c.n));
  // Busiest window: reduce keeps the bucket with the highest count.
  const peak = counts.reduce((a, b) => (b.n > a.n ? b : a), counts[0]);

  // RENDER: PanelShell > row of bars > caption.
  return (
    <PanelShell title="Operational rhythms" sub="When the fleet is busiest" icon={TrendingUp}>
      {/* No `items-end` on the row: that sizes each column to its own content, which leaves
          the bar track with no height for a percentage to resolve against — and the bars
          silently render at zero. The row stretches; the track inside takes the slack. */}
      {/* Bar row. WHY no `items-end` on it (cross-Q, see the note): that would size each */}
      {/* column to its content and the bar's % height would resolve against nothing and */}
      {/* render as zero. */}
      <div ref={ref} className="flex h-[150px] gap-3">
        {/* One column per window. */}
        {counts.map((c) => (
          <div key={c.label} className="flex h-full flex-1 flex-col items-center gap-2">
            {/* Bar track: flex-1 fills the column; items-end puts the bar on the bottom */}
            {/* axis. */}
            <div className="flex w-full flex-1 items-end">
              {/* Lit at the cap and falling away underneath, so a bar reads as a column of
                  light standing on the axis rather than a filled rectangle. */}
              {/* The bar itself. Height is a PERCENT of the max (at least 5% so tiny values */}
              {/* stay visible) and is 0% until inView - the CSS `transition-[height]` then */}
              {/* animates it growing. */}
              <div
                className="w-full rounded-t-[6px] transition-[height] duration-700 ease-out"
                style={{
                  height: inView ? `${Math.max(5, (c.n / max) * 100)}%` : "0%",
                  background:
                    "linear-gradient(180deg, #6ef5dc 0%, #34f5c5 22%, #1fa9a0 62%, rgba(24,92,96,0.28) 100%)",
                  boxShadow: "0 0 20px -6px rgba(52,245,197,0.75)",
                }}
              />
            </div>
            {/* Window label under the bar. */}
            <span className="font-mono text-[9.5px] text-faint">{c.label}</span>
          </div>
        ))}
      </div>
      {/* Caption: 'Busiest around 12 PM' or 'No runs recorded yet.' */}
      <p className="mt-4 border-t border-white/8 pt-3 text-[12px] text-muted-foreground">
        {entries.length === 0 ? (
          "No runs recorded yet."
        ) : (
          <>
            Busiest around <span className="font-semibold text-brand-2">{peak.label}</span>
          </>
        )}
      </p>
    </PanelShell>
  );
}

// Severity definitions for the ring: key, label, CSS colour variable and an icon.
const OUTCOMES = [
  { key: "ok", label: "Healthy", color: "var(--ok)", icon: ShieldCheck },
  { key: "warn", label: "Advisory", color: "var(--warn)", icon: TriangleAlert },
  { key: "crit", label: "Critical", color: "var(--crit)", icon: CircleAlert },
] as const;

// WHY a hand-drawn SVG instead of a chart library (cross-Q): three arcs and a label do not justify
// a dependency, and drawing it directly makes stroke, gaps and caps match the page exactly.
/** Outcome mix as a ring. SVG rather than a chart library: three arcs and a label do not
 * justify the dependency, and drawing it directly means the stroke, the gap and the cap all
 * match the rest of the page exactly. */
// OutcomeBreakdown: ring chart of ok / warn / crit runs.
export function OutcomeBreakdown({ entries }: { entries: ActivityEntry[] }) {
  // Total runs (centre label).
  const total = entries.length;
  // Count per severity.
  const counts = OUTCOMES.map((o) => ({ ...o, n: entries.filter((e) => e.severity === o.key).length }));

  // R = ring radius.
  const R = 54;
  // C = circumference = 2 * PI * R: the full length of the circle's outline.
  const C = 2 * Math.PI * R;
  // offset advances as each arc is drawn so arcs follow each other around the circle.
  let offset = 0;

  // RENDER: PanelShell > [ring + centre number] and a legend list.
  return (
    <PanelShell title="Outcome breakdown" sub="How runs resolved" icon={Layers}>
      <div className="flex items-center gap-6">
        {/* Ring wrapper: relative so the centre number can be absolutely centred on top of */}
        {/* the svg. */}
        <div className="relative grid size-[140px] shrink-0 place-items-center">
          {/* THE RING TRICK: each arc is a <circle> with fill=none and a stroke. */}
          {/* strokeDasharray='<dash> <gap>' draws only part of the outline; strokeDashoffset */}
          {/* shifts where it starts. `-rotate-90` makes 0 start at 12 o'clock. */}
          <svg
            width="140"
            height="140"
            viewBox="0 0 140 140"
            className="-rotate-90"
            /* The arcs glow in their own colour rather than sitting flat on the panel —
               a filter on the whole ring is cheaper than three blurred duplicates. */
            style={{ filter: "drop-shadow(0 0 7px rgba(52,245,197,0.28))" }}
          >
            {/* Track: a faint full circle under the arcs. */}
            <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="13" />
            {/* Arcs (only if there are runs): one circle per severity with n > 0. */}
            {total > 0 &&
              counts.map((c) => {
                // Skip severities with zero runs.
                if (c.n === 0) return null;
                // Arc length = share of runs x full circumference.
                const len = (c.n / total) * C;
                // Build the circle element: dash = length minus a 3-unit gap; offset = - (sum of
                // previous arcs).
                const el = (
                  <circle
                    key={c.key}
                    cx="70"
                    cy="70"
                    r={R}
                    fill="none"
                    stroke={c.color}
                    strokeWidth="13"
                    strokeLinecap="butt"
                    strokeDasharray={`${Math.max(0, len - 3)} ${C - Math.max(0, len - 3)}`}
                    strokeDashoffset={-offset}
                  />
                );
                // Move the start point for the next arc, then return this circle.
                offset += len;
                return el;
              })}
          </svg>
          {/* Centre label: total runs, absolutely positioned over the ring. */}
          <div className="absolute text-center">
            <div className="font-heading text-[24px] font-bold leading-none tabular-nums">{total}</div>
            <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">runs</div>
          </div>
        </div>

        {/* Severity glyphs, not colour swatches. A shield, a warning triangle and an alert
            circle say which row is which without relying on colour alone. */}
        {/* Legend list. WHY icons AND colour (cross-Q, see the note): a shield / triangle / */}
        {/* alert circle identify the row without relying on colour alone (accessibility). */}
        <ul className="flex-1 space-y-3">
          {/* One row per severity: icon, label, count. */}
          {counts.map((c) => (
            <li key={c.key} className="flex items-center gap-2.5 text-[13px]">
              {/* `<c.icon />` = render the icon component stored in the table row. */}
              <c.icon className="size-[15px] shrink-0" style={{ color: c.color }} aria-hidden />
              <span className="flex-1 text-muted-foreground">{c.label}</span>
              <span className="font-mono tabular-nums text-foreground">{c.n}</span>
            </li>
          ))}
        </ul>
      </div>
    </PanelShell>
  );
}

// Tile: one KPI card (icon, label, animated value with optional unit, a small note).
function Tile({ icon: Icon, value, unit, label, note }: {
  icon: typeof Activity; value: number; unit?: string; label: string; note: string;
}) {
  // Animate the number from 0 to `value`.
  const animated = useCountUp(value, 900);
  // RENDER: flex column; label row, value, note.
  return (
    /* Flex column with the value pushed apart from the caption so the tile reads the same
       whether it sits at its natural height or is stretched to match the panel beside it. */
    <div className="flex flex-col justify-between rounded-[12px] border border-white/10 bg-[rgba(10,14,22,0.66)] p-3.5 backdrop-blur-xl transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-[rgba(52,245,197,0.45)]">
      {/* Top row: label left, icon right. */}
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11.5px] text-muted-foreground">{label}</span>
        <Icon className="text-brand-2" size={14} />
      </div>
      {/* Value: rounded animated number plus an optional unit like '/100'. */}
      <div className="font-heading text-[24px] font-bold leading-none tabular-nums text-foreground">
        {Math.round(animated)}
        {unit && <span className="ml-0.5 font-mono text-[13px] text-faint">{unit}</span>}
      </div>
      {/* Note line. */}
      <div className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-brand-2">{note}</div>
    </div>
  );
}

// ActivityTiles: four readouts, all derived from the log.
/** Four derived readouts. Each is computed from the log, so they move when it does. */
export function ActivityTiles({ entries }: { entries: ActivityEntry[] }) {
  const total = entries.length;
  // ok / crit counts.
  const ok = entries.filter((e) => e.severity === "ok").length;
  const crit = entries.filter((e) => e.severity === "crit").length;
  // Resolution score = healthy share as a rounded percent (0 when no runs).
  const score = total === 0 ? 0 : Math.round((ok / total) * 100);
  // Distinct agents used: a Set removes duplicates, .size counts them.
  const agents = new Set(entries.map((e) => e.agentKey)).size;
  // Clean streak: how many of the most recent runs (newest-first) were NOT critical, counted until
  // the first critical.
  // Consecutive most-recent runs that did not end critical — entries are newest-first.
  let streak = 0;
  for (const e of entries) {
    if (e.severity === "crit") break;
    streak++;
  }

  // RENDER: 2x2 grid; `auto-rows-fr` makes both rows share the height equally.
  return (
    /* auto-rows-fr so the two rows split whatever height the row gives this cell evenly,
       instead of both hugging their content and leaving a gap underneath. */
    <div className="grid auto-rows-fr grid-cols-2 gap-3">
      {/* Score tile. */}
      <Tile icon={TrendingUp} value={score} unit="/100" label="Resolution score" note="Healthy share" />
      {/* Streak tile. */}
      <Tile icon={Clock} value={streak} label="Clean streak" note="Runs since a critical" />
      {/* Agents-engaged tile: 'of N deployed' where N = number of known agent keys. */}
      <Tile icon={Activity} value={agents} label="Agents engaged" note={`of ${Object.keys(AGENT_LABELS).length} deployed`} />
      {/* Criticals tile. */}
      <Tile icon={AlertTriangle} value={crit} label="Criticals" note="Needs a human" />
    </div>
  );
}
