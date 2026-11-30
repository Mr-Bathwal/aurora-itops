// =====================================================================================
// FILE: app/run/run-page-client.tsx  -  THE /run PAGE (specialist agents + orchestrator tabs)
// [Client Component]
// =====================================================================================
// WHAT IT DOES: three agent tabs (System Health, Log Analyzer, Backup & DR) and a fourth
// Orchestrator tab.
// Each agent tab has a pre-run state (MascotConsole with suggestions), a loading state (skeletons)
// and a result
// state (ReasoningTrace + ReportCard).
// KEYWORDS: 'use client', useState with a lazy initialiser, THREE useRunAgent hooks (one per
// agent), a lookup table
//           (Record<AgentTabValue, ...>) instead of if/else chains, useRef + useEffect for a ONE-
// TIME autorun,
//           router.replace to keep ?tab= in the URL, derived values (kv, outcome, showSkeleton,
// showRunPanel),
//           conditional rendering, AnimatePresence (framer-motion), props passed to child
// components.
// FLOW: pick tab -> type or click a suggestion -> runCurrent() -> useRunAgent().run() -> API ->
// data -> trace
//       parsed by parseHealthKv/parseBackupKv, outcome by inferOutcome -> render trace + report
// card.
// 'use client': state, effects and browser APIs are used here.
"use client";

// React hooks: state, side effects, and a ref.
import { useEffect, useRef, useState } from "react";
// useRouter to update the URL without a full reload.
import { useRouter } from "next/navigation";
// Icons.
import { Play, RefreshCw } from "lucide-react";
// framer-motion: AnimatePresence animates components as they leave the tree; motion.div animates a
// div.
import { AnimatePresence, motion } from "framer-motion";
// Page heading component.
import { PageHeader } from "@/components/aurora/page-header";
// Tabs and their type guards (isAgentTab / isRunTab check that a string is a valid tab).
import { AgentTabs, isAgentTab, isRunTab, type AgentTabValue, type RunTabValue } from "@/components/run/agent-tabs";
// The pre-run console: a chat-like box where the operator types or picks a suggestion.
import { MascotConsole } from "@/components/run/mascot-console";
// Shows the agent's tool calls and results as a step-by-step trace.
import { ReasoningTrace } from "@/components/run/reasoning-trace";
// Shows the final report, the outcome chip and the key-value rows.
import { ReportCard } from "@/components/run/report-card";
// Decorative background.
import { RunBackdrop } from "@/components/run/run-backdrop";
// The Orchestrator tab (plain English to the router).
import { OrchestratorConsole } from "@/components/orchestrator/orchestrator-console";
// Loading skeleton blocks.
import { Skeleton } from "@/components/ui/skeleton";
// Button from the UI kit.
import { Button } from "@/components/ui/button";
// The hook that calls the API and records history.
import { useRunAgent } from "@/hooks/use-run-agent";
// inferOutcome: severity and label from the report text.
import { inferOutcome } from "@/lib/outcome";
// Parsers that read exact numbers from the trace.
import { parseBackupKv, parseHealthKv } from "@/lib/parse-trace";

// PLAN: what each agent will do, shown before and during a run. A Record keyed by tab, so adding a
// tab forces a new entry.
// WHY lookup tables keyed by the agent tab (cross-Q): data lives in `Record<AgentTabValue, ...>`
// objects instead of if/else chains, so adding a fourth agent is one new key per table and
// TypeScript flags any table where it is missing.
const PLAN: Record<AgentTabValue, string> = {
  health: "Plan: inspect CPU, memory, disk, network, and top processes; flag anything above 85%.",
  log: "Plan: read the log file, then count and summarize errors and warnings.",
  backup: "Plan: back up the data folder, then check disaster-recovery status.",
};

// SUGGESTIONS: clickable example prompts per agent. For the health agent they are real queries; for
// the others they narrate the fixed playbook (those endpoints take no query).
/** For the health agent these are real queries the operator can send; for the other two
 * they narrate the fixed playbook, since those endpoints take no query. */
const SUGGESTIONS: Record<AgentTabValue, string[]> = {
  health: [
    "Check memory usage",
    "Which process is using the most RAM?",
    "Check all drives and disk usage",
    "Check my network speed",
  ],
  log: ["Read the log file", "Count errors and warnings", "Summarize what actually matters"],
  backup: ["Back up the data folder", "Check disaster-recovery status", "Report the snapshot timestamp"],
};

// AGENT_META: display name and colour per agent.
const AGENT_META: Record<AgentTabValue, { name: string; color: string }> = {
  health: { name: "System Health", color: "#34f5c5" },
  log: { name: "Log Analyzer", color: "#5ac8ff" },
  backup: { name: "Backup & DR", color: "#2f7fe0" },
};

// TITLE: the report card heading per agent.
const TITLE: Record<AgentTabValue, string> = {
  health: "Health report",
  log: "Log summary",
  backup: "Backup & DR report",
};

// The component. Props come from the SERVER component page.tsx: initialTab (from ?tab=) and autorun
// (from ?autorun=1).
// SERVER vs CLIENT SPLIT (cross-Q): app/run/page.tsx is a Server Component that reads ?tab= and
// ?autorun= from the URL and passes them here as props; this file is the Client Component that owns
// the interactive state.
export function RunPageClient({ initialTab, autorun }: { initialTab: string | null; autorun: boolean }) {
  // router: used to update the URL when the tab changes.
  const router = useRouter();
  // Lazy initialiser: the function runs only on the first render. Use the URL's tab if it is valid,
  // otherwise 'health'.
  // Lazy initial state `useState(() => ...)`: the function runs only on the FIRST render, so
  // validating the URL value happens once, not on every render.
  const [activeTab, setActiveTab] = useState<RunTabValue>(() => (isRunTab(initialTab) ? initialTab : "health"));
  // ONE useRunAgent per agent, so each tab keeps its own result, loading and error state.
  // WHY three hook instances instead of one (cross-Q): each agent keeps its OWN result, loading and
  // error, so switching tabs does not lose or mix reports.
  const health = useRunAgent("health");
  const log = useRunAgent("log");
  const backup = useRunAgent("backup");
  // A lookup object so the code can say runners[agentTab].
  const runners = { health, log, backup };

  // On the orchestrator tab agentTab is null: it has no runner of its own because it hands the
  // request to one of these three on the server.
  // Null on the orchestrator tab, which has no runner of its own — it hands the request to
  // one of these three on the server side instead.
  // isAgentTab is a TYPE GUARD: it narrows the string to health | log | backup, or null.
  const agentTab = isAgentTab(activeTab) ? activeTab : null;
  // current = the active agent's hook object (or null on the orchestrator tab).
  const current = agentTab ? runners[agentTab] : null;

  // A ref survives re-renders without causing one. Used as a flag so autorun fires only ONCE.
  const autoranRef = useRef(false);
  // Effect with an empty dependency array: runs once after the first render.
  useEffect(() => {
    // Already ran: do nothing (also protects against React StrictMode running effects twice in
    // development).
    // WHY a ref and not state for the autorun flag (cross-Q): changing a ref does not re-render,
    // and the value survives re-renders - ideal for 'have I already done this?'.
    if (autoranRef.current) return;
    // If the URL said ?autorun=1 and the tab is an agent tab...
    if (autorun && isRunTab(initialTab) && isAgentTab(initialTab)) {
      // Flip the flag first.
      autoranRef.current = true;
      // ...start that agent's run (used by deep links from other pages).
      runners[initialTab].run();
    }
    // The linter wants `runners` in the dependency list, but adding it would re-run the effect; the
    // empty array is intentional here.
    // An exhaustive-deps override is acceptable here: the effect is intentionally mount-only (a
    // deep link should auto-run exactly once).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // handleTabChange: switch tab and keep the URL in sync.
  function handleTabChange(tab: RunTabValue) {
    // Update state.
    setActiveTab(tab);
    // router.replace (not push) updates ?tab= without adding a history entry; scroll:false keeps
    // the scroll position.
    // WHY router.replace with scroll:false (cross-Q): the tab is mirrored into the URL so it can be
    // bookmarked/shared, but without adding a history entry per click and without jumping to the
    // top.
    router.replace(`/run?tab=${tab}`, { scroll: false });
  }

  // runCurrent: only the health endpoint accepts a query; the other two always run their fixed
  // playbook.
  /** Only the health endpoint accepts a query; the others always run their fixed playbook. */
  function runCurrent(query?: string) {
    // Optional chaining: do nothing if there is no current agent.
    current?.run(agentTab === "health" ? query : undefined);
  }

  // DERIVED VALUES (computed each render, not stored in state): kv = the key-value rows, parsed
  // from the trace. Nested ternary: health -> parseHealthKv, backup -> parseBackupKv, otherwise
  // undefined.
  // DERIVED data (no state): the key/value rows are parsed from the agent's tool trace each render
  // - cheap, and always consistent with `current.data`.
  const kv = current?.data
    ? agentTab === "health"
      ? parseHealthKv(current.data.trace)
      : agentTab === "backup"
      ? parseBackupKv(current.data.trace)
      : undefined
    : undefined;
  // outcome = severity and label inferred from the report text (or null before a result exists).
  const outcome = current?.data ? inferOutcome(current.data.report) : null;
  // showSkeleton: a request is in flight and there is no data yet. `!!` converts to a real boolean.
  // WHY `!!` (cross-Q): `current?.loading` may be undefined; `!!` coerces to a strict boolean for
  // clean conditions.
  const showSkeleton = !!current?.loading && !current?.data;
  // showRunPanel: an agent tab with no data and not loading = show the pre-run MascotConsole.
  const showRunPanel = !!current && !current.data && !current.loading;

  // RENDER, top to bottom: (1) RunBackdrop (decoration); (2) PageHeader with a subtitle that
  // depends on the tab; (3) AgentTabs, whose onValueChange is handleTabChange; (4)
  // OrchestratorConsole, only when no agent tab is active; (5) inside AnimatePresence, the
  // MascotConsole pre-run state with the agent's name, colour, plan, suggestions and
  // onRun=runCurrent (animated in/out with framer-motion); (6) the RESULTS grid, shown while
  // loading or when data exists: on the left a Skeleton or the ReasoningTrace, on the right a
  // Skeleton or the ReportCard (title, severity, label, report text and kv rows); (7) a 'Run again'
  // Button, shown when data exists and disabled while loading (a spinner icon swaps in).
  // RENDER OVERVIEW: backdrop -> header -> tabs -> either the Orchestrator console (no agent
  // selected) or an agent area: [pre-run MascotConsole] OR [results grid: trace on the left, report
  // card on the right] -> 'Run again' button.
  return (
    <div>
      {/* Decorative animated background. */}
      <RunBackdrop />

      {/* Page header; the subtitle changes with the tab. */}
      <PageHeader
        eyebrow="Agent run"
        title="Specialist agents"
        subtitle={
          agentTab
            ? "Pick an agent and watch it reason, call its tools, and produce a verified report."
            : "Not sure which agent you need? Describe the problem and the orchestrator picks one for you."
        }
      />
      {/* Tab bar. Controlled component: `value` comes from state, onValueChange writes back */}
      {/* (and updates the URL). */}
      <AgentTabs value={activeTab} onValueChange={handleTabChange} />

      {/* The orchestrator is a tab here rather than a page of its own: choosing an agent by
          name and describing a problem are the same task, so they live behind the same
          control. */}
      {/* The Orchestrator tab has no agent (agentTab is null), so it renders its own */}
      {/* console. */}
      {!agentTab && <OrchestratorConsole />}

      {/* The console — the pre-run state: the chat rail you drive the agent from on the left,
          the agent itself on the right. It carries the page's only robot. The tendril scene
          that used to sit above this held a second copy of the same figure, which read as a
          duplicate rather than as two moments of one flow. */}
      {/* AnimatePresence lets a component play an EXIT animation before it is removed from */}
      {/* the DOM; mode='wait' finishes the exit before the next element enters. */}
      <AnimatePresence mode="wait">
        {/* Show the pre-run console only for an agent tab that has no data and is not */}
        {/* loading. The motion.div `key` changes per agent so each tab gets its own */}
        {/* enter/exit animation. */}
        {showRunPanel && agentTab && (
          <motion.div
            key={`entry-${agentTab}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {/* Chat-like console: shows the agent name/colour, the plan, clickable */}
            {/* suggestions, and whether free text is accepted (only the health agent takes a */}
            {/* query). */}
            <MascotConsole
              agentName={AGENT_META[agentTab].name}
              color={AGENT_META[agentTab].color}
              plan={PLAN[agentTab]}
              suggestions={SUGGESTIONS[agentTab]}
              acceptsQuery={agentTab === "health"}
              onRun={runCurrent}
              loading={current.loading}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results */}
      {/* Results area: appears once a run is loading or has data. */}
      {agentTab && current && (current.loading || current.data) && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="grid grid-cols-1 gap-4.5 lg:grid-cols-[1.5fr_1fr] lg:items-start"
        >
          {/* LEFT column: while loading with no data show skeleton placeholders (prevents */}
          {/* layout jump), otherwise the step-by-step reasoning trace. */}
          {showSkeleton ? (
            <div className="panel-deep space-y-3 rounded-[20px] border p-4.5">
              {/* Skeleton bars imitate the shape of the trace while waiting. */}
              <Skeleton className="h-5 w-2/3 bg-white/5" />
              <Skeleton className="h-14 w-full bg-white/5" />
              <Skeleton className="h-14 w-full bg-white/5" />
              <Skeleton className="h-14 w-full bg-white/5" />
            </div>
          ) : (
            <ReasoningTrace
              trace={current.data?.trace ?? []}
              plan={PLAN[agentTab]}
              loading={current.loading}
            />
          )}

          {/* RIGHT column: skeleton, or the report card (title, severity chip, label, text */}
          {/* and key-values), or nothing. */}
          {showSkeleton ? (
            <div className="panel-deep space-y-3 rounded-[20px] border p-4.5">
              <Skeleton className="h-5 w-1/2 bg-white/5" />
              <Skeleton className="h-4 w-full bg-white/5" />
              <Skeleton className="h-4 w-5/6 bg-white/5" />
              <Skeleton className="h-4 w-2/3 bg-white/5" />
            </div>
          ) : current.data && outcome ? (
            <ReportCard
              title={TITLE[agentTab]}
              severity={outcome.severity}
              label={outcome.label}
              report={current.data.report}
              kv={kv}
            />
          ) : null}
        </motion.div>
      )}

      {/* 'Run again' appears only after a result exists; it re-runs the same agent (no */}
      {/* query) and is disabled while loading. */}
      {current?.data && (
        <div className="mt-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 bg-card"
            onClick={() => runCurrent()}
            disabled={current.loading}
          >
            {/* Spinner while loading, otherwise a play icon. */}
            {current.loading ? (
              <RefreshCw className="animate-spin" size={15} />
            ) : (
              <Play size={15} />
            )}
            Run again
          </Button>
        </div>
      )}
    </div>
  );
}
