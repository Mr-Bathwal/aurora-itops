// FILE: src/components/activity/media-audit-trail.tsx - a 2x2 grid of short looping video previews,
// one per kind of fix. KEYWORDS: static data array, VideoTile (plays on hover only), lazy media,
// .map with key.
// 'use client': the VideoTile controls playback in the browser.
"use client";

// VideoTile: muted video that plays only while hovered (keeps the page light).
import { VideoTile } from "@/components/ui/video-tile";

// Static demo data: video file, event title, agent name and type. NOTE: these are illustrative
// clips shipped in /public, not live data.
const MEDIA = [
  { src: "/media/video/library/cpu-rack-blue.mp4", event: "CPU spike diagnosed", agent: "System Health", type: "Diagnostics Viz [Local Video]" },
  { src: "/media/video/library/server-rack-repair.mp4", event: "Service restart executed", agent: "Auto-Remediate", type: "Server Rack Repair [Local Video]" },
  { src: "/media/video/library/drive-bay-hands.mp4", event: "Backup volume swapped", agent: "Backup & DR", type: "Memory & Drive Fix [Local Video]" },
  { src: "/media/video/library/fiber-optic-glow.mp4", event: "Network path reconfigured", agent: "Log Analyzer", type: "Network Reconfiguration [Local Video]" },
];

// WHY play on hover only (cross-Q): autoplaying four videos costs bandwidth and CPU; hover-to-play
// keeps the page fast by default.
/** "Media Audit Trail" bento panel — a grid of locally-stored video previews, one per
 * kind of fix/event, muted and playing only on hover to keep the page light by default. */
// Component: purely presentational.
export function MediaAuditTrail() {
  return (
    // RENDER: a column with a small heading and a 2-column grid of tiles.
    <div className="flex h-full flex-col">
      {/* Section heading. */}
      <div className="mb-3 font-mono text-[10.5px] uppercase tracking-[0.18em] text-faint">Media audit trail</div>
      {/* Two-column grid (`flex-1` makes it fill the remaining height). */}
      <div className="grid flex-1 grid-cols-2 gap-2.5">
        {/* One tile per item; key={item.src} (unique file path). */}
        {MEDIA.map((item) => (
          <VideoTile key={item.src} src={item.src} title={item.event} subtitle={`${item.agent} — ${item.type}`} />
        ))}
      </div>
    </div>
  );
}
