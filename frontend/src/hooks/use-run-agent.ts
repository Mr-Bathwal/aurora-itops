// =====================================================================================
// FILE: hooks/use-run-agent.ts  -  THE HOOK BEHIND EVERY "RUN AGENT" BUTTON
// =====================================================================================
// KEYWORDS: custom hook, useState for data/loading/error, async function with try/catch/finally, a
// Zustand store
//           (useActivityStore) to record history, inferOutcome (status chip), toast notifications
// (sonner),
//           union type RunnableAgent, Record<K, V> lookup tables.
// FLOW: run() -> loading true -> call the API -> store the result -> infer the outcome -> add to
// the activity log
//       -> toast -> loading false (in finally, so it ALWAYS resets).
// 'use client': hooks and state, so this runs in the browser.
// WHY a custom hook (cross-Q): the 'call API -> track loading/error -> save to history -> toast'
// routine is identical for all three agents, so it is written once and reused (no copy-paste in
// three components).
"use client";

// useState: local state inside the hook.
import { useState } from "react";
// sonner: small toast-notification library.
import { toast } from "sonner";
// The typed API client and the report type.
import { api, type AgentReport } from "@/lib/api";
// Zustand store that keeps the run history.
import { useActivityStore } from "@/lib/activity-store";
// inferOutcome: turns the report text into a severity + label for the status chip.
import { inferOutcome } from "@/lib/outcome";

// Union type: only these three agent keys are allowed. TypeScript rejects anything else.
export type RunnableAgent = "health" | "log" | "backup";

// Lookup table (Record<RunnableAgent, string>) of the 'what it ran' text shown in the activity log.
const ACTION_LABEL: Record<RunnableAgent, string> = {
  health: "cpu · memory · disk",
  log: "read_log_file",
  backup: "create_backup · check_dr",
};

// Another lookup table: the display name used in toasts.
const RUN_LABEL: Record<RunnableAgent, string> = {
  health: "System Health",
  log: "Log Analyzer",
  backup: "Backup & DR",
};

// useRunAgent(agentKey): one instance per agent card. Returns run(), data, loading and error.
// One INSTANCE per agent: calling useRunAgent('health') and useRunAgent('log') gives two
// independent sets of state.
export function useRunAgent(agentKey: RunnableAgent) {
  // The last successful result (report + trace) or null.
  const [data, setData] = useState<AgentReport | null>(null);
  // True while a request is in flight (drives the spinner and disabled button).
  const [loading, setLoading] = useState(false);
  // Error message to show, or null.
  const [error, setError] = useState<string | null>(null);
  // Select ONLY the `add` action from the store. A selector means this hook re-renders only if
  // `add` changes (it never does).
  // WHY a selector `(s) => s.add` (cross-Q): subscribing only to the function means this component
  // does NOT re-render when the history list changes.
  const add = useActivityStore((s) => s.add);

  // run(): the function the button calls. `query` is optional.
  // run() is async: it awaits the network call; `query` only matters for the health agent.
  async function run(query?: string) {
    // Show the spinner.
    setLoading(true);
    // Clear any previous error.
    setError(null);
    // try / catch / finally.
    try {
      // Pick the right endpoint for this agent with a ternary chain: health -> systemHealth(query),
      // log -> logAnalysis(), otherwise backup().
      const result =
        agentKey === "health" ? await api.systemHealth(query) : agentKey === "log" ? await api.logAnalysis() : await api.backup();
      // Keep the result so the report card and trace can render it.
      setData(result);
      // inferOutcome scans the report text (with a negation check, so 'not resolved' is never
      // green).
      const outcome = inferOutcome(result.report);
      // Record this run in the Zustand activity store (it is persisted to localStorage and capped
      // at 200 entries).
      add({
        agentKey,
        action: ACTION_LABEL[agentKey],
        severity: outcome.severity,
        outcomeLabel: outcome.label,
        report: result.report,
      });
      // Success toast with the outcome label as its description.
      toast.success(`${RUN_LABEL[agentKey]} finished`, { description: outcome.label });
      // Return the result so the caller can use it directly.
      return result;
    // Network error, a 4xx/5xx ApiError, or anything else thrown above.
    } catch (e) {
      // Use the Error's message when there is one.
      // `e instanceof Error` narrows the unknown caught value to something with a .message (catch
      // variables are `unknown` in strict TypeScript).
      const message = e instanceof Error ? e.message : "Something went wrong";
      // Show it inline.
      setError(message);
      // And as an error toast.
      toast.error(`${RUN_LABEL[agentKey]} failed`, { description: message });
      // Return null so callers can tell it failed.
      // WHY return null instead of throwing (cross-Q): the error is already shown (inline + toast);
      // returning null lets the caller continue without its own try/catch.
      return null;
    // finally runs on success AND failure, so the spinner can never get stuck.
    } finally {
      // Hide the spinner.
      setLoading(false);
    }
  }

  // Return an object and give it an explicit type with `as`, so callers see the exact signature of
  // run().
  // WHY the explicit `as {...}` type (cross-Q): it documents the hook's public contract and keeps
  // the inferred return type from widening.
  return { run, data, loading, error } as {
    run: (query?: string) => Promise<AgentReport | null>;
    data: AgentReport | null;
    loading: boolean;
    error: string | null;
  };
}
