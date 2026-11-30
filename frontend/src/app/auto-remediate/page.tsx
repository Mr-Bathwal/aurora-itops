// =====================================================================================
// FILE: src/app/auto-remediate/page.tsx  -  THE AUTO-REMEDIATE PAGE (/auto-remediate): a scroll-
// told story + the console that drives the chain
// =====================================================================================
// KEYWORDS: Client Component page, chat-style history state (Exchange[]), API call -> inferOutcome
// -> Zustand history -> toast, `replayToken` (bump to remount/re-animate a child), SectionBand /
// SectionHeading layout components,
//           four 'chapters': intro, animated graph, console, workflow chart.
// BACKEND CHAIN BEING DRIVEN (backend/auto_ops.py, a LangGraph graph): diagnose (Log Analyzer) ->
// decide (router: does this need Backup & DR?) -> act (Backup & DR, only if needed) -> verify
// (supervisor writes the report).
// 'use client': local state, event handlers, toasts.
"use client";

// useState for the transcript, loading flag and animation tokens.
import { useState } from "react";
// sonner: toast notifications (success / error popups).
import { toast } from "sonner";
// Layout building blocks: a full-width section band (with a tone) and a heading with eyebrow +
// subtitle.
import { SectionBand } from "@/components/aurora/section-band";
import { SectionHeading } from "@/components/aurora/section-heading";
// Decorative animated background.
import { PlexusBackdrop } from "@/components/auto-remediate/plexus-backdrop";
// Chapter 1: what the chain is.
import { ProcessIntro } from "@/components/auto-remediate/process-intro";
// Chapter 2: an animated graph that lights up stage by stage.
import { RemediationGraph } from "@/components/auto-remediate/remediation-graph";
// Chapter 3: the chat-like console, plus its `Exchange` type.
import { RunConsole, type Exchange } from "@/components/auto-remediate/run-console";
// Chapter 4: the workflow timeline of the last run.
import { WorkflowChart } from "@/components/auto-remediate/workflow-chart";
// Typed API client (`api.autoRemediate`).
import { api } from "@/lib/api";
// Turns report text into a severity chip (see lib/outcome.ts).
import { inferOutcome } from "@/lib/outcome";
// Global run history (Zustand).
import { useActivityStore } from "@/lib/activity-store";

/** Auto-remediate, told as a scroll.
 *
 * Four chapters in the landing page's own band grammar: what the chain is, the chain lighting
 * up stage by stage, the console you drive it from, and the workflow it produced. The bands
 * sit on the page floor and on pure black rather than on a plate — the graph is a dark scene
 * and wants the room dark behind it, exactly as the home page's outcome band does.
 */
// Default export = the /auto-remediate route.
export default function AutoRemediatePage() {
  // history = the transcript: one Exchange per prompt, holding either a result or an error.
  const [history, setHistory] = useState<Exchange[]>([]);
  // loading = a chain run is in flight.
  const [loading, setLoading] = useState(false);
  // replayToken: a counter bumped on EVERY run. It is passed to the graph; changing it makes the
  // child remount its animated layer so the story replays while the request is in flight (a common
  // trick: change a React `key`/prop to restart an animation).
  // Bumped on every run so the graph remounts its animated layer and retells the story with
  // the request in flight.
  const [replayToken, setReplayToken] = useState(0);
  // startedAt: epoch ms when the run started, stamped in the click handler so the chart's clock
  // never has to reset itself from inside an effect.
  // Stamped here, in the handler, so the workflow chart's clock never has to reset itself
  // from inside an effect.
  const [startedAt, setStartedAt] = useState<number | null>(null);
  // Selector for the store's `add` action only.
  const add = useActivityStore((s) => s.add);

  // handleSend: called by the console (button, Enter, suggestion chip).
  async function handleSend(prompt: string) {
    // Ignore sends while a run is already in progress (prevents double submit).
    if (loading) return;
    // Unique id for this exchange (timestamp).
    const id = Date.now();
    // Show the spinner, remember the start time, bump the replay token.
    setLoading(true);
    setStartedAt(Date.now());
    // Functional update (t => t + 1) so rapid clicks never lose an increment.
    setReplayToken((t) => t + 1);

    // try: call the backend.
    try {
      // POST /api/auto-remediate - the request text steers the Log Analyzer and the router.
      const data = await api.autoRemediate(prompt);
      // Compute the severity chip from the report text.
      const outcome = inferOutcome(data.report);
      // Append the exchange; functional update again so we never overwrite a concurrent change.
      setHistory((h) => [...h, { id, prompt, result: data, error: null }]);
      // Record the run in the persisted activity store; the action label depends on whether backup
      // remediation ran.
      add({
        agentKey: "auto",
        action: data.needs_backup ? "diagnose → remediate → verify" : "diagnose → verify",
        severity: outcome.severity,
        outcomeLabel: outcome.label,
        report: data.report,
      });
      // Success toast with the outcome as description.
      toast.success("Chain complete", { description: outcome.label });
    // catch: store the error as an exchange (shown in the transcript) and show an error toast.
    } catch (e) {
      const message = e instanceof Error ? e.message : "Something went wrong";
      setHistory((h) => [...h, { id, prompt, result: null, error: message }]);
      toast.error("Chain failed", { description: message });
    // finally: always stop the spinner.
    } finally {
      setLoading(false);
    }
  }

  // lastResult: the most recent exchange that has a result. `[...history]` COPIES before
  // `.reverse()` because reverse mutates in place (mutating state is a React bug).
  const lastResult = [...history].reverse().find((x) => x.result)?.result ?? null;
  // Severity of that last result, or null if there is none yet.
  const outcome = lastResult ? inferOutcome(lastResult.report) : null;

  // RENDER: Fragment root. Four chapters stacked top to bottom.
  return (
    <>
      {/* Background texture behind the whole scroll. */}
      <PlexusBackdrop />

      {/* Every band below is transparent so the field reads through the whole scroll — the
          floor bands paint nothing by default, and the raised one trades its opaque
          `--bg-2` for the same colour at 68%, which keeps the chapter break without
          punching a hole in the backdrop. */}

      {/* 1 — What it is. */}
      {/* CHAPTER 1: intro to what the chain is (floor = no panel background). */}
      <SectionBand tone="floor">
        <ProcessIntro />
      </SectionBand>

      {/* 2 — The chain, lighting stage by stage as it comes into view. */}
      {/* CHAPTER 2: the animated graph. replayToken restarts its animation each run. */}
      <SectionBand tone="floor">
        <SectionHeading
          eyebrow="The chain"
          sub="One diagnosis, one decision, and only the lanes that decision opens. Every wire here is an edge in the graph the backend actually walks."
        >
          Watch the current move through it.
        </SectionHeading>
        {/* Spacing wrapper for the graph. */}
        <div className="mt-12">
          <RemediationGraph replayToken={replayToken} />
        </div>
      </SectionBand>

      {/* 3 + 4 — Drive it, then read what it did. Raised, so the working half of the page
          separates from the story half the way the home page's chapters do. */}
      {/* CHAPTERS 3 + 4: a 'raised' band (slightly lighter, translucent so the backdrop */}
      {/* shows through). */}
      <SectionBand tone="raised" className="-mb-36 bg-[rgba(12,15,20,0.68)] backdrop-blur-[2px]">
        <SectionHeading
          eyebrow="Run it"
          sub="Send one message and four stages answer — the diagnosis, the routing decision, the fix if one was needed, and the supervisor's verdict."
        >
          Talk to the chain.
        </SectionHeading>

        {/* The console, width-capped and centred. */}
        <div className="mx-auto mt-12 max-w-[900px]">
          <RunConsole history={history} loading={loading} onSend={handleSend} />
        </div>

        {/* The workflow chart for the last run (receives the result, loading flag, outcome */}
        {/* and start time). */}
        <div className="mx-auto mt-6 max-w-[900px]">
          <WorkflowChart result={lastResult} loading={loading} outcome={outcome} startedAt={startedAt} />
        </div>
      </SectionBand>
    </>
  );
}
