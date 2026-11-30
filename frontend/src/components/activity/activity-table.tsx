// FILE: src/components/activity/activity-table.tsx - THE RUN-HISTORY TABLE (two variants: 'compact'
// = time/agent/outcome, 'full' = timestamp/id/operator/agent/action/outcome)
// KEYWORDS: presentational component, early returns for empty/compact, .map with key={e.id},
// shadcn-style Table primitives (semantic <table>), badge component, defensive formatting.
// Table primitives that render real <table>/<thead>/<tr>/<td> elements (WHY real tables, cross-Q:
// screen readers and keyboard users get proper row/column semantics for free).
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
// StatusBadge: coloured chip for ok / warn / crit.
import { StatusBadge } from "@/components/aurora/status";
// AGENT_LABELS / AGENT_COLOR lookups and the entry type from the store.
import { AGENT_LABELS, AGENT_COLOR, type ActivityEntry } from "@/lib/activity-store";
// Date formatting helpers.
import { formatClock, formatTimestamp } from "@/lib/format";

// AgentAvatar: a small round badge showing the agent's first letter in its accent colour, followed
// by the agent's name.
function AgentAvatar({ agentKey }: { agentKey: ActivityEntry["agentKey"] }) {
  // Look up the accent colour for this agent.
  const color = AGENT_COLOR[agentKey];
  return (
    // RENDER: inline-flex row = coloured circle + label.
    <span className="inline-flex items-center gap-2">
      {/* The circle: `${color}22` / `${color}55` append hex alpha (22 = ~13% opacity, 55 = */}
      {/* ~33%) to the colour for a soft fill and border. */}
      <span
        className="grid size-5 shrink-0 place-items-center rounded-full text-[9px] font-bold"
        style={{ background: `${color}22`, color, border: `1px solid ${color}55` }}
      >
        {AGENT_LABELS[agentKey].charAt(0)}
      </span>
      {/* Agent name text. */}
      {AGENT_LABELS[agentKey]}
    </span>
  );
}

// ActivityTable: `variant` defaults to 'full'.
export function ActivityTable({ entries, variant = "full" }: { entries: ActivityEntry[]; variant?: "compact" | "full" }) {
  // EARLY RETURN for the empty state (no rows -> a friendly message, not an empty table).
  if (entries.length === 0) {
    return <div className="px-3 py-10 text-center text-sm text-muted-foreground">No runs yet — run an agent to see activity here.</div>;
  }

  // COMPACT variant: fewer columns for narrow panels.
  if (variant === "compact") {
    // RENDER: header row + one body row per entry.
    return (
      <Table>
        {/* Header: three column titles. */}
        <TableHeader>
          <TableRow>
            <TableHead>Time</TableHead>
            <TableHead>Agent</TableHead>
            <TableHead>Outcome</TableHead>
          </TableRow>
        </TableHeader>
        {/* Body: .map over entries; key={e.id} is the unique id assigned by the store, so */}
        {/* React tracks rows correctly. */}
        <TableBody>
          {entries.map((e) => (
            <TableRow key={e.id}>
              <TableCell className="font-mono text-[12px] text-muted-foreground">{formatClock(e.timestamp)}</TableCell>
              <TableCell>{AGENT_LABELS[e.agentKey]}</TableCell>
              <TableCell>
                <StatusBadge severity={e.severity}>{e.outcomeLabel}</StatusBadge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  // FULL variant (default): all six columns.
  return (
    <Table>
      {/* Header row (hover disabled so the heading does not highlight). */}
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Timestamp</TableHead>
          <TableHead>Event ID</TableHead>
          <TableHead>Operator</TableHead>
          <TableHead>Agent</TableHead>
          <TableHead>Action</TableHead>
          <TableHead>Outcome</TableHead>
        </TableRow>
      </TableHeader>
      {/* Body rows. The row hover effect (scale 1.007 + background) is purely CSS. */}
      <TableBody>
        {entries.map((e) => (
          <TableRow
            key={e.id}
            className="cursor-default transition-all duration-150 hover:relative hover:z-1 hover:scale-[1.007] hover:bg-white/[0.035] hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]"
          >
            <TableCell className="font-mono text-[12px] text-muted-foreground">{formatTimestamp(e.timestamp)}</TableCell>
            {/* Short event id = the part of the id before the first '-' (the timestamp */}
            {/* half). */}
            <TableCell className="font-mono text-[11px] text-faint">{e.id.split("-")[0]}</TableCell>
            <TableCell>{e.operator}</TableCell>
            <TableCell>
              <AgentAvatar agentKey={e.agentKey} />
            </TableCell>
            <TableCell className="font-mono text-[12px] text-muted-foreground">{e.action}</TableCell>
            <TableCell>
              <StatusBadge severity={e.severity}>{e.outcomeLabel}</StatusBadge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
