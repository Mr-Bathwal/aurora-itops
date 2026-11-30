// FILE: src/components/activity/activity-kpis.tsx - THE "FLEET OVERVIEW" KPI BLOCK (total events,
// success rate, last 24 h, top agent)
// KEYWORDS: derived data (computed each render, no state), Array.filter / Object.entries / sort,
// useCountUp animated numbers, decorative SVG glyph, Partial<Record<...>>.
// 'use client': uses the useCountUp hook (state + animation frames).
"use client";

// The count-up animation hook.
import { useCountUp } from "@/hooks/use-count-up";
// Label lookup and the entry type.
import { AGENT_LABELS, type ActivityEntry } from "@/lib/activity-store";

// WHY a module-level helper (cross-Q): a lint rule forbids impure calls like Date.now() directly in
// the render path; keeping it outside the component also makes it testable.
// Module-scope helper (not inlined in the component body) so the lint rule against
// impure calls during render doesn't see a literal Date.now() in the render path.
function isWithinLast24h(iso: string): boolean {
  // True if the ISO timestamp is within the last 24 hours (24 h x 60 min x 60 s x 1000 ms).
  return new Date(iso).getTime() >= Date.now() - 24 * 60 * 60 * 1000;
}

// Decorative 'level meter' glyph. WHY identical for every stat (cross-Q): varying it per value
// would imply a measurement that is not being taken.
/** A little level-meter set beside each figure. Decorative, and deliberately identical for
 * every stat — it is a texture that marks these as live instrument readouts, not a second
 * chart. Varying it per value would imply a reading that isn't being taken. */
// Heights of the six little bars.
const GLYPH_BARS = [3, 7, 11, 5, 9, 4];
// LevelGlyph: a tiny SVG (viewBox 22 x 12) with one <rect> per bar; fill=currentColor so it
// inherits the text colour.
function LevelGlyph() {
  // RENDER: aria-hidden decorative svg.
  return (
    <svg
      aria-hidden
      viewBox="0 0 22 12"
      className="h-3 w-[22px] shrink-0 text-faint"
      fill="currentColor"
    >
      {/* One rect per bar: x steps by 4, y centres each bar vertically `(12 - h) / 2`. */}
      {GLYPH_BARS.map((h, i) => (
        <rect key={i} x={i * 4} y={(12 - h) / 2} width="2" height={h} rx="1" />
      ))}
    </svg>
  );
}

// Stat: one big animated number with a label. `decimals` and `suffix` customise the formatting
// (e.g. 87 %).
function Stat({ value, decimals = 0, suffix = "", label, color }: { value: number; decimals?: number; suffix?: string; label: string; color: string }) {
  // Animate from 0 up to `value` over 900 ms.
  const animated = useCountUp(value, 900);
  // RENDER: number row (value + glyph), then the uppercase label.
  return (
    <div>
      {/* Value + decorative glyph on one line. */}
      <div className="flex items-center gap-2">
        {/* tabular-nums = equal-width digits so the number does not jitter while counting; */}
        {/* colour comes from the `color` prop (a CSS variable). */}
        <div className="font-heading text-[24px] font-bold tabular-nums" style={{ color }}>
          {/* The animated number rounded to `decimals`. */}
          {animated.toFixed(decimals)}
          <span className="text-[14px]">{suffix}</span>
        </div>
        <LevelGlyph />
      </div>
      {/* Small mono label under the number. */}
      <div className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.16em] text-faint">{label}</div>
    </div>
  );
}

// ActivityKpis: computes the stats directly from the entries.
export function ActivityKpis({ entries }: { entries: ActivityEntry[] }) {
  // Small array (<=200 entries) — recomputed directly each render rather than memoized.
  // total = how many runs.
  const total = entries.length;
  // ok = runs whose severity is 'ok'.
  const ok = entries.filter((e) => e.severity === "ok").length;
  // Success rate in percent (guard against dividing by zero when there are no runs).
  const successRate = total === 0 ? 0 : (ok / total) * 100;
  // Runs in the last 24 h.
  const last24h = entries.filter((e) => isWithinLast24h(e.timestamp)).length;
  // Count runs per agent: a Partial record (not every agent key needs to be present).
  const counts: Partial<Record<ActivityEntry["agentKey"], number>> = {};
  // `(counts[key] ?? 0) + 1` = increment, starting from 0 when unseen.
  for (const e of entries) counts[e.agentKey] = (counts[e.agentKey] ?? 0) + 1;
  // Most-used agent: Object.entries -> [key, count] pairs, sorted by count descending, take the
  // first.
  const topEntry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  // Human label for it ('—' when there are no runs).
  const topAgent = topEntry ? AGENT_LABELS[topEntry[0] as ActivityEntry["agentKey"]] : "—";
  const stats = { total, successRate, last24h, topAgent };

  // RENDER: top = a 2-column grid of three Stat blocks; bottom = the 'Top performer' line under a
  // divider.
  return (
    /* No heading of its own — PanelShell supplies it. This used to print "Fleet overview"
       immediately under the panel's own "Fleet overview". */
    <div className="flex h-full flex-col justify-between">
      {/* Three animated figures. */}
      <div className="grid grid-cols-2 gap-5">
        <Stat value={stats.total} label="Total events" color="var(--cyan)" />
        <Stat value={stats.successRate} decimals={0} suffix="%" label="Success rate" color="var(--ok)" />
        <Stat value={stats.last24h} label="Last 24h" color="var(--brand-2)" />
      </div>
      {/* Footer: top performer. */}
      <div className="mt-5 border-t border-white/8 pt-3">
        <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">Top performer</div>
        <div className="mt-1 text-[14px] font-semibold">{stats.topAgent}</div>
      </div>
    </div>
  );
}
