// =====================================================================================
// FILE: src/app/activity/page.tsx  -  THE "DASHBOARD / ACTIVITY & AUDIT LOG" PAGE (/activity)
// =====================================================================================
// KEYWORDS: Client Component page, Zustand selector (useActivityStore), composition of
// presentational panels, CSS grid layout (3 columns), fixed full-bleed background layer, React
// Fragment root.
// DATA: everything on this page is derived from `entries` = the run history that useRunAgent saves
// into the persisted Zustand store (localStorage). HONEST NOTE: so this is the BROWSER's history of
// runs, not the server's `runs` table.
// LAYOUT: Row 1 = three equal panels (rhythms | KPIs | outcome breakdown). Row 2 = timeline chart
// (2/3) + tiles (1/3). Row 3 = the full log 'rack'.
// 'use client': reads a browser-persisted store, so it is a Client Component.
"use client";

// Shared page heading component (eyebrow + title + subtitle).
import { PageHeader } from "@/components/aurora/page-header";
// KPI numbers (total, success rate, last 24 h, top agent).
import { ActivityKpis } from "@/components/activity/activity-kpis";
// The 14-day timeline chart and its status chip.
import { ActivityTimelineChart, TimelineStatus } from "@/components/activity/activity-timeline-chart";
// The log table presented as a 'rack of drawers'.
import { LogRack } from "@/components/activity/log-rack";
// Smaller dashboard panels and the PanelShell wrapper that gives them a consistent card look.
import {
  ActivityTiles,
  OperationalRhythms,
  OutcomeBreakdown,
  PanelShell,
} from "@/components/activity/activity-panels";
// The persisted run-history store.
import { useActivityStore } from "@/lib/activity-store";

// WHY no outer card (cross-Q): a frame inside a frame looked heavy and covered the backdrop; cards
// sitting directly on the background read like instruments on a surface.
/** Activity & audit log.
 *
 * The panels sit *directly on the field* — there is no outer card. An earlier version
 * wrapped the whole dashboard in one big bordered panel, which put a frame inside a frame
 * and, worse, covered the backdrop it was supposed to be sitting on. Cards on open space is
 * what makes a dashboard feel like instruments laid out on a surface rather than a document.
 *
 * The backdrop is fixed rather than scrolling with the content: the field is the room, and
 * a room does not slide upward when you read further down the page.
 */
// Default export = the /activity route.
export default function ActivityPage() {
  // SELECTOR `(s) => s.entries`: subscribe ONLY to the entries array; the page re-renders when a
  // new run is recorded, not for unrelated store changes.
  const entries = useActivityStore((s) => s.entries);

  // RENDER OVERVIEW: a Fragment (<>) root so the fixed background layer and the content are
  // siblings with no extra wrapper div.
  return (
    <>
      {/* The field. Fixed, full-bleed, behind everything on this route. Scrimmed only enough
          to keep text legible — the whole point of the image is that it is visible. */}
      {/* BACKGROUND LAYER: `fixed inset-0 -z-10` = pinned to the viewport and behind */}
      {/* everything; `pointer-events-none` so it never blocks clicks; aria-hidden = */}
      {/* decorative. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        {/* Layer 1: the image, cover-sized and centred. */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url(/media/images/hero/activity-field.webp)" }}
        />
        {/* Layer 2: a dark vertical gradient (scrim) so text on top stays legible. */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, rgba(5,7,7,0.36), rgba(5,7,7,0.58) 55%, rgba(5,7,7,0.8))",
          }}
        />
      </div>

      {/* Page heading. */}
      <PageHeader
        eyebrow="Operations"
        title="Dashboard"
        subtitle="Every run is recorded — who triggered it, which agent acted, what it did, and the outcome."
      />

      {/* Summary, as two rows rather than three independent stacks.
       *
       * Stacking each column separately left the shortest one dead-ending halfway down the
       * section while another ran on — a ragged bottom edge with a hole in it. Rows keep the
       * panels aligned: three equal questions across the top (when, how much, how it went),
       * then the trend given the width it needs with the derived readouts beside it. */}
      {/* ROW 1: `grid-cols-1 lg:grid-cols-3` = stacked on small screens, three equal columns */}
      {/* on large. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Panel: when / how often runs happen. */}
        <OperationalRhythms entries={entries} />

        {/* PanelShell = reusable card with a title and subtitle; its child is the KPI block. */}
        <PanelShell title="Fleet overview" sub="Across the whole log">
          <ActivityKpis entries={entries} />
        </PanelShell>

        {/* Panel: breakdown of outcomes (ok / warn / crit). */}
        <OutcomeBreakdown entries={entries} />
      </div>

      {/* ROW 2: the chart takes two of three columns (`lg:col-span-2`), the tiles take the */}
      {/* last one. */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* PanelShell with an `action` slot (a small status chip rendered in the header). */}
        <PanelShell
          title="Event activity"
          sub="Last 14 days"
          action={<TimelineStatus entries={entries} />}
          className="lg:col-span-2"
        >
          {/* The wrapper owns the height — see the note in the chart about ResponsiveContainer. */}
          <div className="h-[210px]">
            <ActivityTimelineChart entries={entries} title="" />
          </div>
        </PanelShell>

        {/* Derived readout tiles beside the chart. */}
        <ActivityTiles entries={entries} />
      </div>

      {/* The record, as a rack of drawers in its own chassis — it carries its own frame and
          header, so it is deliberately not wrapped in a PanelShell. */}
      {/* ROW 3: the full event log; it has its own frame so it is not wrapped in a */}
      {/* PanelShell. */}
      <div className="mt-4">
        <LogRack entries={entries} />
      </div>
    </>
  );
}
