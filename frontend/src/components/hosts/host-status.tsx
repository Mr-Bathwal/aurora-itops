// FILE: src/components/hosts/host-status.tsx - SHARED VISUAL VOCABULARY FOR A HOST (status pill,
// connection badge, 'seen 3m ago')
// KEYWORDS: lookup table (Record<Union, config>) instead of if/else chains, `as const`,
// accessibility (colour is never the only signal), presentational components, relative time
// formatting.
// 'use client': kept for consistency with the other UI components (this file has no hooks itself).
"use client";

// Icons for the three connection types.
import { Cloud, HardDrive, Terminal } from "lucide-react";
// Types only (`import type`): erased at build time, they add no code to the bundle.
import type { ConnectionType, HostStatus } from "@/lib/control-api";

// WHY a dot AND a text label (cross-Q): colour alone fails for people with colour-vision deficiency
// (~8% of men), and 'which server is broken' is exactly what you cannot afford to misread.
/** Shared vocabulary for how a host is doing and how it is reached.
 *
 * Both dots carry a shape or a label as well as a colour. Colour alone fails for the ~8% of
 * men with a colour vision deficiency, and "which of these servers is broken" is exactly the
 * question you cannot afford to answer wrongly.
 */

// STATUS lookup table: a Record keyed by the HostStatus union means TypeScript forces an entry for
// EVERY status (adding a status without styling it is a compile error).
const STATUS: Record<HostStatus, { label: string; dot: string; text: string; ring: string }> = {
  // Each entry holds the label and the Tailwind classes for dot, text and ring colour (ok = green,
  // warn = amber, crit = red, faint = grey).
  online: { label: "Online", dot: "bg-ok", text: "text-ok", ring: "ring-ok/30" },
  pending: { label: "Awaiting enrolment", dot: "bg-warn", text: "text-warn", ring: "ring-warn/30" },
  error: { label: "Unreachable", dot: "bg-crit", text: "text-crit", ring: "ring-crit/30" },
  offline: { label: "Offline", dot: "bg-faint", text: "text-faint", ring: "ring-white/10" },
};

// StatusPill: small rounded pill with a coloured dot and the label.
export function StatusPill({ status }: { status: HostStatus }) {
  // Look up the config; `?? STATUS.offline` is a safe default if the backend ever sends an unknown
  // status.
  const s = STATUS[status] ?? STATUS.offline;
  // RENDER: outer pill (ring + text colour) containing a tiny dot (aria-hidden: decorative, hidden
  // from screen readers) and the text label.
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium ring-1 ${s.ring} ${s.text}`}
    >
      <span className={`size-1.5 rounded-full ${s.dot}`} aria-hidden />
      {s.label}
    </span>
  );
}

// CONNECTION lookup: label + icon COMPONENT per connection type. `as const` freezes the literal
// values so the types stay precise.
const CONNECTION = {
  local: { label: "This server", Icon: HardDrive },
  agent: { label: "Agent", Icon: Cloud },
  ssh: { label: "SSH", Icon: Terminal },
} as const;

// ConnectionBadge: shows how the host is reached (This server / Agent / SSH).
export function ConnectionBadge({ type }: { type: ConnectionType }) {
  // Same defensive lookup with a default.
  const c = CONNECTION[type] ?? CONNECTION.local;
  // RENDER: bordered pill with the icon and the label. `<c.Icon />` renders the icon component
  // stored in the table (property name is capitalised so JSX treats it as a component).
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
      <c.Icon size={12} className="text-brand" />
      {c.label}
    </span>
  );
}

// WHY relative time (cross-Q): 'what matters is whether the host checked in recently enough to
// trust the reading', not the exact timestamp.
/** "3 minutes ago". Relative because the absolute timestamp is never the question — what you
 * want to know is whether this host checked in recently enough to trust the reading. */
// relativeTime(iso): ISO date string -> '12s ago' / '3m ago' / '5h ago' / '2d ago'.
export function relativeTime(iso: string | null): string {
  // No timestamp at all -> 'never'.
  if (!iso) return "never";
  // Parse to epoch milliseconds.
  const then = new Date(iso).getTime();
  // Invalid date string -> NaN -> 'unknown'.
  if (Number.isNaN(then)) return "unknown";
  // Seconds since then; Math.max(0, ...) avoids negative values when the server clock is slightly
  // ahead.
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  // Under a minute -> seconds.
  if (seconds < 60) return `${seconds}s ago`;
  // Then minutes (< 60), hours (< 24), otherwise days - each step rounds the previous unit.
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
