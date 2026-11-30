// FILE: src/components/orchestrator/route-flow.tsx - A THREE-BOX DIAGRAM: Request -> Orchestrator
// (matched agent) -> Result. KEYWORDS: small presentational sub-components (FlowNode,
// FlowConnector), ReactNode children, active state styling, `line-clamp-2`, HTML entities (&hellip;
// &rarr;).
// ReactNode: type for children.
import type { ReactNode } from "react";
// Arrow icon used as the connector.
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusBadge, StatusDot } from "@/components/aurora/status";
import type { Severity } from "@/lib/outcome";

// FlowNode: a bordered box with a small label and content; `active` highlights it (brand border +
// soft gradient).
function FlowNode({ label, children, active }: { label: string; children: ReactNode; active?: boolean }) {
  return (
    // RENDER: card whose classes switch with `active`.
    <div
      className={cn(
        "flex-1 rounded-[20px] border border-border bg-card p-3.5 transition-colors duration-300",
        active && "border-brand/50 bg-grad-soft"
      )}
    >
      {/* Small uppercase caption (Request / Orchestrator / Result). */}
      <div className="mb-1.5 text-[10px] uppercase tracking-[0.1em] text-faint">{label}</div>
      {/* The box's content slot. */}
      {children}
    </div>
  );
}

// FlowConnector: the arrow between boxes; rotated 90 degrees so it points DOWN when the boxes are
// stacked on mobile (`sm:rotate-0` points right on wider screens).
function FlowConnector() {
  return (
    <div className="flex items-center justify-center py-1 sm:w-6 sm:py-0">
      <ArrowRight className="rotate-90 text-cyan sm:rotate-0" size={16} />
    </div>
  );
}

// RouteFlow props: the request text, matched agent label (or null), outcome chip data (or null) and
// whether routing is pending.
export function RouteFlow({
  requestText,
  matchedLabel,
  outcome,
  pending,
}: {
  requestText: string;
  matchedLabel: string | null;
  outcome: { severity: Severity; label: string } | null;
  pending: boolean;
}) {
  // RENDER: three boxes with connectors; a column on phones, a row from `sm` up.
  return (
    <div className="mb-5 flex flex-col sm:flex-row sm:items-stretch">
      {/* Box 1: the user's request (clamped to two lines) or a dash. */}
      <FlowNode label="Request">
        <span className="line-clamp-2 text-[13.5px] font-medium">{requestText ? `“${requestText}”` : "—"}</span>
      </FlowNode>
      <FlowConnector />
      {/* Box 2: the orchestrator's state - pending (live amber dot 'Routing…'), matched */}
      {/* (green dot 'Matched -> Agent') or waiting. Highlighted once matched. */}
      <FlowNode label="Orchestrator" active={!!matchedLabel}>
        {pending ? (
          <span className="flex items-center gap-2 text-[13.5px] font-semibold">
            <StatusDot severity="warn" live /> Routing&hellip;
          </span>
        ) : matchedLabel ? (
          <span className="flex items-center gap-2 text-[13.5px] font-semibold">
            <StatusDot severity="ok" /> Matched &rarr; {matchedLabel}
          </span>
        ) : (
          <span className="text-[13.5px] text-muted-foreground">Waiting for request</span>
        )}
      </FlowNode>
      <FlowConnector />
      {/* Box 3: the outcome badge once known, otherwise an idle badge. */}
      <FlowNode label="Result">{outcome ? <StatusBadge severity={outcome.severity}>{outcome.label}</StatusBadge> : <StatusBadge severity="idle">Pending</StatusBadge>}</FlowNode>
    </div>
  );
}
