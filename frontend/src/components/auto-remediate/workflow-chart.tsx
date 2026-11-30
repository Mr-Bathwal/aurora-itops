// =====================================================================================
// FILE: src/components/auto-remediate/workflow-chart.tsx  -  THE 4-ROW "WORKFLOW" TIMELINE FOR THE
// LAST AUTO-REMEDIATION RUN
// =====================================================================================
// KEYWORDS: derived row statuses (queued | running | done | skipped), lookup table (STATUS_META),
// custom hook useElapsed (timer that only sets state inside a timer callback), accordion rows with
// AnimatePresence height animation,
//           staggered entrance (delay = index x 0.05 capped), honest UI: shows only what the
// backend actually returned.
// HONEST DESIGN NOTE (cross-Q): /api/auto-remediate is ONE request that returns the FINISHED chain,
// so during a run there is no true per-stage progress - every stage says 'in flight' and only the
// elapsed clock is live. To resolve rows one by one the backend would have to stream (SSE from
// auto_ops.py after each node); this component already takes per-row statuses so that change would
// not need a rewrite.
// 'use client'.
"use client";

// useState + useEffect for the elapsed timer and each row's open/closed state.
import { useEffect, useState } from "react";
// framer-motion: AnimatePresence (animate leaving elements) + motion (animated elements).
import { AnimatePresence, motion } from "framer-motion";
// Status icons.
import { Check, ChevronDown, CircleDashed, Loader2, MinusCircle } from "lucide-react";
// Prose: safe text rendering.
import { Prose } from "@/components/aurora/prose";
// StatusBadge: coloured chip.
import { StatusBadge } from "@/components/aurora/status";
import { cn } from "@/lib/utils";
// Type of the chain result: { report, diagnosis, needs_backup, remediation }.
import type { AutoRemediateResult } from "@/lib/api";
import type { Severity } from "@/lib/outcome";

/** The full workflow, row by row, for someone who wants to read what actually happened.
 *
 * Honest about what it can know. `/api/auto-remediate` is one POST that returns the finished
 * chain, so while a run is in flight there is no per-stage truth to report — every stage says
 * "in flight" and the elapsed clock is the only live number on the page. The moment the
 * response lands each row resolves to what really ran, including the stage that did not.
 *
 * Making the rows resolve one at a time would need the backend to stream (SSE off
 * `auto_ops.py`, emitting after each node). The component already takes per-row statuses, so
 * that change lands here without a rewrite.
 */

// Four possible row states as a string-literal union.
type RowStatus = "queued" | "running" | "done" | "skipped";

// STATUS_META: icon, colour class and label for each state (a Record, so TypeScript forces all four
// to be present).
const STATUS_META: Record<RowStatus, { icon: typeof Check; tone: string; label: string }> = {
  queued: { icon: CircleDashed, tone: "text-faint", label: "Queued" },
  running: { icon: Loader2, tone: "text-brand-2", label: "In flight" },
  done: { icon: Check, tone: "text-ok", label: "Complete" },
  skipped: { icon: MinusCircle, tone: "text-muted-foreground", label: "Skipped" },
};

// WHY startedAt is passed IN (cross-Q, see the note): an effect that resets its own clock must call
// setState synchronously, which is the cascading-render pattern the React Compiler lint rule
// forbids; the start time belongs to the click event anyway.
/** `startedAt` is stamped by the caller in the click handler rather than here in an effect.
 * An effect that resets its own clock has to setState synchronously to do it, which is the
 * cascading-render pattern the compiler's lint rule exists to stop; the timestamp belongs to
 * the event that started the run anyway. Only the ticker sets state, and it does so from a
 * timer callback. A stale tick from a previous run reads as a negative age and floors to 0. */
// useElapsed: milliseconds since the run started, updating 10x per second while running.
function useElapsed(running: boolean, startedAt: number | null) {
  // `now` = the latest clock reading (0 until the first tick).
  const [now, setNow] = useState(0);

  // Effect: only tick while a run is in flight.
  useEffect(() => {
    // Not running (or never started) -> no timer.
    if (!running || startedAt == null) return;
    // setInterval every 100 ms writes Date.now() into state (state is set from a TIMER CALLBACK,
    // not synchronously in the effect body).
    const id = window.setInterval(() => setNow(Date.now()), 100);
    // Cleanup: clear the timer when the run ends or the component unmounts.
    return () => window.clearInterval(id);
  }, [running, startedAt]);

  // elapsed = now - startedAt, floored at 0 (a stale tick from an older run would otherwise be
  // negative).
  return startedAt == null ? 0 : Math.max(0, now - startedAt);
}

// Row: one stage of the workflow. Props: position (index/total), name, who ran it, status, optional
// body text, a note and whether it starts expanded.
function Row({
  index,
  total,
  name,
  who,
  status,
  body,
  note,
  defaultOpen,
}: {
  index: number;
  total: number;
  name: string;
  who: string;
  status: RowStatus;
  body?: string | null;
  note?: string;
  defaultOpen?: boolean;
}) {
  // Local open/closed state (starts open if defaultOpen).
  const [open, setOpen] = useState(!!defaultOpen);
  // Look up icon, colour and label for the current status.
  const meta = STATUS_META[status];
  // Icon component in a variable (capitalised).
  const Icon = meta.icon;
  // Only finished rows that have text can be expanded.
  const expandable = status === "done" && !!body;

  // RENDER: a fade-up row = [left rail with the status icon and a connector line] + [body card with
  // a header button and an expandable text area].
  return (
    // Stagger: delay grows with the row index (capped at 6 rows) so the list cascades in.
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 6) * 0.05 }}
      className="flex gap-4"
    >
      {/* Rail */}
      {/* Left rail: status circle on top, vertical connector line below (except on the last */}
      {/* row). */}
      <div className="flex w-8 shrink-0 flex-col items-center">
        {/* Status circle: border/background colours switch with `status` (cn() adds classes */}
        {/* conditionally). */}
        <div
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full border transition-colors",
            status === "done" && "border-ok/45 bg-ok-soft",
            status === "running" && "border-brand/50 bg-grad-soft",
            status === "queued" && "border-white/10 bg-white/[0.02]",
            status === "skipped" && "border-white/10 bg-white/[0.02]"
          )}
        >
          {/* Icon spins while running (Tailwind `animate-spin`). */}
          <Icon size={15} className={cn(meta.tone, status === "running" && "animate-spin")} />
        </div>
        {/* Connector to the next row, drawn only when this is not the last row; green */}
        {/* gradient once done. */}
        {index < total - 1 && (
          <div
            className={cn(
              "my-1 w-px flex-1",
              status === "done" ? "bg-gradient-to-b from-ok/50 to-brand/25" : "bg-white/8"
            )}
          />
        )}
      </div>

      {/* Body */}
      {/* Body card. */}
      <div className={cn("mb-3 min-w-0 flex-1 rounded-[16px] border border-white/8 bg-[rgba(10,14,22,0.55)] transition-colors", status === "skipped" && "opacity-60")}>
        {/* Header button: clicking toggles the body ONLY if it is expandable; disabled */}
        {/* otherwise (also removes it from keyboard focus). */}
        <button
          type="button"
          onClick={() => expandable && setOpen((o) => !o)}
          disabled={!expandable}
          className={cn("flex w-full items-center gap-3 px-4 py-3 text-left", expandable && "cursor-pointer")}
        >
          {/* Left: stage name + who ran it + the explanatory note. */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-heading text-[14px] font-semibold text-foreground">{name}</span>
              <span className="font-mono text-[11.5px] text-faint">{who}</span>
            </div>
            {note && <p className="mt-1 text-[12.5px] leading-[1.5] text-muted-foreground">{note}</p>}
          </div>
          {/* Right: status label ('In flight', 'Complete'...), then a chevron that rotates */}
          {/* when open. */}
          <span className={cn("shrink-0 font-mono text-[11px] uppercase tracking-[0.12em]", meta.tone)}>
            {meta.label}
          </span>
          {expandable && (
            <ChevronDown size={15} className={cn("shrink-0 text-faint transition-transform duration-200", open && "rotate-180")} />
          )}
        </button>

        {/* AnimatePresence animates the body OUT when it closes (initial={false}: no */}
        {/* animation on first render). */}
        <AnimatePresence initial={false}>
          {/* Expand/collapse: height animates between 0 and `auto` (framer-motion measures */}
          {/* the natural height) - the cross-fade of opacity makes it smooth. */}
          {open && expandable && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.2, 0.7, 0.2, 1] }}
              className="overflow-hidden"
            >
              {/* The text content of the stage (model prose, rendered safely). */}
              <div className="border-t border-white/8 px-4 py-3">
                <Prose text={body ?? ""} className="text-[13px] leading-[1.6] text-muted-foreground" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// WorkflowChart: props = the last result, loading flag, outcome chip data and the start time.
export function WorkflowChart({
  result,
  loading,
  outcome,
  startedAt,
}: {
  result: AutoRemediateResult | null;
  loading: boolean;
  outcome: { severity: Severity; label: string } | null;
  /** When the in-flight run was dispatched, or null if nothing has run. */
  startedAt: number | null;
}) {
  // Live elapsed time while loading.
  const elapsed = useElapsed(loading, startedAt);

  // Shared status for stages 1, 2 and 4: running while loading, done once a result exists,
  // otherwise queued.
  const phase: RowStatus = loading ? "running" : result ? "done" : "queued";
  // Remediation stage has an extra state: 'skipped' when the router decided no backup work was
  // needed.
  const remediateStatus: RowStatus = loading
    ? "running"
    : result
      ? result.needs_backup
        ? "done"
        : "skipped"
      : "queued";

  // The four rows as DATA, then rendered with .map below (keeps the JSX short and the content in
  // one place).
  const rows = [
    {
      name: "Diagnostic intake",
      who: "Log Analyzer",
      status: phase,
      body: result?.diagnosis,
      note: "Reads the log file, counts errors and warnings, and writes a diagnosis.",
      defaultOpen: true,
    },
    {
      name: "Decision route",
      who: "Supervisor",
      status: phase,
      // Stage 2 text is a FIXED explanation chosen from `needs_backup` (not model output).
      body: result
        ? result.needs_backup
          ? "The diagnosis points at a backup or disaster-recovery failure, so the chain routes to remediation."
          : "The diagnosis does not implicate backups, so remediation is skipped and the chain goes straight to verification."
        : null,
      note: "Decides whether the finding implicates backup or DR.",
    },
    {
      name: "Remediation",
      who: "Backup & DR",
      status: remediateStatus,
      body: result?.remediation,
      note:
        result && !result.needs_backup
          ? "Not run — the router did not send work down this lane."
          : "Creates a timestamped backup and checks disaster-recovery posture.",
    },
    {
      name: "Chain verification",
      who: "Supervisor",
      status: phase,
      body: result?.report,
      note: "Reads the whole chain back and states whether the issue is resolved.",
      defaultOpen: true,
    },
  ];

  // RENDER: panel = header (title, summary sentence, elapsed time, outcome chip) + the four rows.
  return (
    <div className="rounded-[24px] border border-white/10 bg-[rgba(8,11,18,0.6)] p-5 backdrop-blur-xl sm:p-6">
      {/* Header row. */}
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/8 pb-4">
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-[16px] font-semibold">Workflow</h3>
          {/* Summary sentence: running / 'Ran N stages (skipping remediation)' / 'Nothing */}
          {/* has run yet'. */}
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {loading
              ? "The chain is running. Stages resolve together — the backend returns the finished run in one response."
              : result
                ? `Ran ${result.needs_backup ? "four" : "three"} stages${result.needs_backup ? "" : ", skipping remediation"}.`
                : "Nothing has run yet. Send a request above and every stage lands here."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {/* Elapsed seconds while loading, 'done' afterwards; hidden before any run. */}
          {(loading || result) && (
            <span className="font-mono text-[12px] tabular-nums text-faint">
              {loading ? `${(elapsed / 1000).toFixed(1)}s` : "done"}
            </span>
          )}
          {/* Outcome chip: the real outcome, or an Idle/Running placeholder. */}
          {outcome ? (
            <StatusBadge severity={outcome.severity}>{outcome.label}</StatusBadge>
          ) : (
            <StatusBadge severity="idle">{loading ? "Running" : "Idle"}</StatusBadge>
          )}
        </div>
      </div>

      {/* The rows. Each Row gets index/total plus the row object spread as props (`{...r}`); */}
      {/* key = the unique stage name. */}
      <div>
        {rows.map((r, i) => (
          <Row key={r.name} index={i} total={rows.length} {...r} />
        ))}
      </div>
    </div>
  );
}
