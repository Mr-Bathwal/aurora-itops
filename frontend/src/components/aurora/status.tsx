// FILE: src/components/aurora/status.tsx - SMALL STATUS PRIMITIVES: StatusBadge (coloured pill) and
// StatusDot (coloured/pulsing dot). KEYWORDS: Record<Union, class> lookup, cn(), semantic colour
// tokens (ok/warn/crit), a 'live' pulse modifier.
// ReactNode for the badge's children.
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
// Severity = 'ok' | 'warn' | 'crit' (from outcome.ts).
import type { Severity } from "@/lib/outcome";

// Class lookup per severity (plus 'idle'); a Record forces an entry for every key so no state can
// be unstyled.
const badgeStyles: Record<Severity | "idle", string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  crit: "bg-crit-soft text-crit",
  idle: "bg-secondary text-muted-foreground",
};

// StatusBadge: pill with the label text; colour from `severity`.
export function StatusBadge({
  severity,
  children,
  className,
}: {
  severity: Severity | "idle";
  children: ReactNode;
  className?: string;
}) {
  // RENDER: inline-flex rounded pill; classes = base + the severity's colours + optional overrides.
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold", badgeStyles[severity], className)}>
      {/* The label text. */}
      {children}
    </span>
  );
}

// StatusDot: a small dot using the global .dot classes; `live` adds a pulsing animation.
export function StatusDot({ severity, live, className }: { severity: Severity; live?: boolean; className?: string }) {
  // RENDER: a single span; classes are added conditionally with `cond && 'class'`.
  return (
    <span
      className={cn(
        "dot",
        severity === "ok" && "dot-ok",
        severity === "warn" && "dot-warn",
        severity === "crit" && "dot-crit",
        live && "dot-live",
        className
      )}
    />
  );
}
