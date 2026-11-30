// =====================================================================================
// FILE: src/components/orchestrator/orchestrator-console.tsx  -  THE "ORCHESTRATOR" TAB: describe a
// problem in plain English, the backend ROUTER picks the right specialist
// =====================================================================================
// KEYWORDS: reuses MascotConsole (same chat-rail UI as the agents), async handler with
// try/catch/finally, API call -> inferOutcome -> activity store -> toast, RouteFlow (Request ->
// Orchestrator -> Result), 'unknown' route handled explicitly.
// BACKEND: POST /api/orchestrate -> backend/orchestrator.py (a LangGraph graph: an LLM router
// chooses health | log | backup | unknown, then runs that specialist ReAct agent).
// 'use client'.
"use client";

// useState for the submitted text, result and loading.
import { useState } from "react";
// Toast notifications.
import { toast } from "sonner";
// Three-box diagram showing Request -> Orchestrator -> Result.
import { RouteFlow } from "@/components/orchestrator/route-flow";
// The same console component the specialist tabs use (consistency).
import { MascotConsole } from "@/components/run/mascot-console";
// Result card (title, severity, text).
import { ReportCard } from "@/components/run/report-card";
import { Skeleton } from "@/components/ui/skeleton";
// Typed API call and the result type { report, agent }.
import { api, type OrchestrateResult } from "@/lib/api";
import { inferOutcome } from "@/lib/outcome";
import { useActivityStore } from "@/lib/activity-store";

// Display name for each possible routing result (a Record keyed by the union, 'unknown' included).
const ROUTE_LABEL: Record<OrchestrateResult["agent"], string> = {
  health: "System Health",
  log: "Log Analyzer",
  backup: "Backup & DR",
  unknown: "No match",
};

// WHY symptoms and not agent names (cross-Q): the point of this tab is that you do NOT need to know
// which specialist owns the problem, so the examples must not give it away.
/** Symptoms, deliberately — not agent names. The whole point of this tab is that you do not
 *  have to know which specialist owns the problem, so the examples must not give it away. */
const EXAMPLES = [
  "How is my server doing right now?",
  "Something went wrong last night",
  "I'm running out of space",
];

// PLAN: the one-line description shown in the console.
const PLAN =
  "Plan: read the request, decide which specialist owns it, run that one, and report back with its verdict.";

// WHY a panel and not a page (cross-Q): it is just 'a way of choosing one of the three specialists
// without knowing their names' - the same job as the tabs on /run, so it lives beside them.
/** The orchestrator, as a panel rather than a page.
 *
 * It stopped deserving a nav slot of its own once you notice what it is: a way of picking
 * one of the three specialists without knowing their names. That is the same job the tabs
 * on /run do, so it belongs beside them — a fourth tab where the choosing is done for you.
 * The route /orchestrator still exists and redirects here, because it was linked from the
 * hero, the footer and the search palette.
 *
 * It wears the same console as the three specialists, for the same reason: it is one of the
 * four things behind that tab strip, and a tab that changes the entire page layout reads as
 * having navigated somewhere rather than having switched. What it replaced was a full-bleed
 * photoreal render of a data centre — a different visual language, on a page whose whole
 * design is a figure standing in the product's own sky.
 *
 * The console does not retire once a result lands, unlike the specialists': routing is a
 * conversation and you will want to ask a second thing. The verdict stacks underneath.
 */
// OrchestratorConsole: no props.
export function OrchestratorConsole() {
  // The request text that was actually submitted (shown in the RouteFlow).
  const [submittedText, setSubmittedText] = useState("");
  // The routing result (or null).
  const [result, setResult] = useState<OrchestrateResult | null>(null);
  // A request is in flight.
  const [loading, setLoading] = useState(false);
  // Selector for the history store's `add`.
  const add = useActivityStore((s) => s.add);

  // handleSubmit: called by the console with the typed text.
  async function handleSubmit(query?: string) {
    // Trim and ignore empty input or a second submit while loading (requireQuery is also enforced
    // by the console).
    const trimmed = (query ?? "").trim();
    if (!trimmed || loading) return;
    // Reset the UI for a fresh request.
    setLoading(true);
    setSubmittedText(trimmed);
    setResult(null);
    try {
      // POST /api/orchestrate: the backend router picks an agent, runs it, and returns { report,
      // agent }.
      const data = await api.orchestrate(trimmed);
      setResult(data);
      // Severity/label chip from the report text.
      const outcome = inferOutcome(data.report);
      // 'unknown' = the router could not map the request to any specialist.
      const isUnmatched = data.agent === "unknown";
      // Record in the persisted history; for 'unknown' force severity warn and label 'No match' so
      // it is never shown green.
      add({
        agentKey: "orchestrator",
        action: `routed → ${ROUTE_LABEL[data.agent]}`,
        severity: isUnmatched ? "warn" : outcome.severity,
        outcomeLabel: isUnmatched ? "No match" : outcome.label,
        report: data.report,
      });
      // Success toast naming the chosen specialist.
      toast.success("Request routed", {
        description: `${ROUTE_LABEL[data.agent]} · ${isUnmatched ? "No match" : outcome.label}`,
      });
    // Failure toast.
    } catch (e) {
      toast.error("Routing failed", {
        description: e instanceof Error ? e.message : "Something went wrong",
      });
    // finally: stop the spinner.
    } finally {
      setLoading(false);
    }
  }

  // Derived values for the render.
  const outcome = result ? inferOutcome(result.report) : null;
  const isUnmatched = result?.agent === "unknown";

  // RENDER: console, route diagram, loading skeleton, result card.
  return (
    <div>
      {/* Console: acceptsQuery + requireQuery (the router needs text), a custom greeting, */}
      {/* the examples as suggestion chips, and handleSubmit as onRun. */}
      <MascotConsole
        agentName="Orchestrator"
        color="#8fe9d0"
        greeting="What's going wrong? Describe the symptom in your own words — you don't need to know which agent handles it."
        plan={PLAN}
        suggestions={EXAMPLES}
        acceptsQuery
        requireQuery
        onRun={handleSubmit}
        loading={loading}
      />

      {/* RouteFlow diagram: the submitted text, which specialist was matched, and the */}
      {/* outcome. */}
      <div className="mt-5">
        <RouteFlow
          requestText={submittedText}
          matchedLabel={result ? ROUTE_LABEL[result.agent] : null}
          outcome={outcome}
          pending={loading}
        />
      </div>

      {/* Skeleton placeholders while the first answer is loading. */}
      {loading && !result && (
        <div className="panel-deep space-y-3 rounded-[20px] border p-4.5">
          <Skeleton className="h-5 w-1/3 bg-white/5" />
          <Skeleton className="h-4 w-full bg-white/5" />
          <Skeleton className="h-4 w-5/6 bg-white/5" />
        </div>
      )}
      {/* Result card once an answer exists (title shows who handled it). */}
      {result && outcome && (
        <ReportCard
          title={`${ROUTE_LABEL[result.agent]} · result`}
          severity={isUnmatched ? "warn" : outcome.severity}
          label={isUnmatched ? "No match" : outcome.label}
          report={result.report}
        />
      )}
    </div>
  );
}
