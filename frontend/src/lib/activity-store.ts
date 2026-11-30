// =====================================================================================
// FILE: lib/activity-store.ts  -  THE ZUSTAND STORE FOR RUN HISTORY (persisted, capped at 200)
// =====================================================================================
// KEYWORDS: Zustand (tiny global state, no providers, no reducers), create(), persist middleware
// (saves to
//           localStorage under 'aurora-ops-activity'), SELECTORS (a component re-renders only when
// the slice it
//           selected changes), immutable update with set(), Omit<> utility type, slice(0, 200) cap.
// WHY NOT REDUX: one list and one `add` action do not justify the ceremony. Components subscribe to
// just what they use.
// 'use client': Zustand hooks only work in client components.
"use client";

// create: Zustand's store factory. It returns a React hook.
// WHY Zustand (cross-Q): tiny global store with NO Provider component, selectors for fine-grained
// re-renders, and a persist middleware in three lines - Redux/Context would be heavier for one
// list.
import { create } from "zustand";
// persist: middleware that saves the store to localStorage and restores it on load, so the audit
// trail survives a refresh.
// WHY persist (cross-Q): the history survives a page reload. LIMIT: it is per browser
// (localStorage), so it is a convenience log; the authoritative audit trail is the backend's `runs`
// table.
import { persist } from "zustand/middleware";
// Severity type reused from outcome.ts.
import type { Severity } from "@/lib/outcome";

// The five kinds of runs the console can make.
export type AgentKey = "health" | "log" | "backup" | "orchestrator" | "auto";

// Display names (Record<AgentKey, string> forces an entry for EVERY key).
export const AGENT_LABELS: Record<AgentKey, string> = {
  health: "System Health",
  log: "Log Analyzer",
  backup: "Backup & DR",
  orchestrator: "Smart Orchestrator",
  auto: "Auto-Remediate",
};

// Accent colours per agent for chips and charts.
export const AGENT_COLOR: Record<AgentKey, string> = {
  health: "#34f5c5",
  log: "#ff6b81",
  backup: "#3e9cff",
  orchestrator: "#34f5c5",
  auto: "#ffc56b",
};

// One history entry.
export interface ActivityEntry {
  // Unique id (set by the store).
  id: string;
  // ISO time of the run (set by the store).
  timestamp: string;
  // Who ran it (set by the store).
  operator: string;
  // Which agent.
  agentKey: AgentKey;
  // What it did (short label).
  action: string;
  // ok / warn / crit from inferOutcome.
  severity: Severity;
  // The chip label such as 'Healthy' or '3 errors'.
  outcomeLabel: string;
  // The full report text.
  report: string;
}

// ActivityState: the shape of the store = data (entries) + actions (add).
interface ActivityState {
  // The history, newest first.
  entries: ActivityEntry[];
  // add() takes an entry WITHOUT the three fields the store fills in itself. Omit<T, keys> builds
  // that type.
  add: (entry: Omit<ActivityEntry, "id" | "timestamp" | "operator">) => void;
}

// Create the store. `create<ActivityState>()(...)` is Zustand's curried form that keeps TypeScript
// inference working with middleware.
// `create<ActivityState>()(...)`: the double call is Zustand's pattern for correct TypeScript
// inference with middleware.
export const useActivityStore = create<ActivityState>()(
  // Wrap it in persist so it is saved to localStorage.
  persist(
    // The store initialiser: `set` is how state is changed.
    (set) => ({
      // Starts empty.
      entries: [],
      // The add action.
      add: (entry) =>
        // set(fn): the function receives the CURRENT state and returns the NEW partial state
        // (immutable update, never mutate).
        // WHY a function inside set() (cross-Q): it receives the latest state, so two quick adds
        // can never overwrite each other (no stale reads).
        set((state) => ({
          // Build a new array: the new entry first, then all the old ones...
          entries: [
            {
              ...entry,
              // Unique id from a timestamp plus a short random string.
              // Math.random is fine here: it runs inside an ACTION (an event), not during render,
              // so purity rules are not violated.
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              // ISO timestamp.
              timestamp: new Date().toISOString(),
              // The operator label is hard-coded to the author's name in this demo (a real build
              // would use the signed-in user).
              // HONEST NOTE: hard-coded demo operator name; a real build would use the signed-in
              // user from useSession.
              operator: "Gourav B.",
            },
            // ...followed by the previous entries.
            ...state.entries,
          // slice(0, 200): keep only the newest 200 so localStorage cannot grow forever.
          // Cap = 200 newest entries (the oldest fall off) so localStorage (about 5 MB limit) can
          // not fill up.
          ].slice(0, 200),
        })),
    }),
    // The persist key in localStorage.
    { name: "aurora-ops-activity" }
  )
);

// lastRunFor: the most recent entry for one agent. `entries` is newest-first, so .find returns the
// latest.
// Selector-style helper: `entries` is newest-first, so .find returns the most recent run for that
// agent.
export function lastRunFor(entries: ActivityEntry[], agentKey: AgentKey) {
  return entries.find((e) => e.agentKey === agentKey);
}
