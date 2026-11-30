// =====================================================================================
// FILE: three/orchestration/use-orchestration-activity.tsx  -  SHARED STATE FOR THE 3D GRAPH (React
// Context): hovered / clicked agent + a per-agent colour derived from the LAST RUN's severity
// =====================================================================================
// STATUS NOTE: the whole src/components/three/orchestration/* set is an OPTIONAL 3D version of the
// dashboard orchestration graph; its entry component (orchestration-showcase.tsx) is NOT imported
// by any page, so none of it is currently mounted.
// KEYWORDS: createContext/useContext with a null default and a throwing hook (misuse is caught),
// useMemo derived state from the Zustand activity store, severity -> colour map (ok mint / warn
// amber / crit red / idle blue), delayed navigation with setTimeout.
// CROSS-Q: WHY pass `navigate` in as a prop instead of calling useRouter() here?  A: see the
// comment on the prop - inside next/dynamic + Suspense the router can resolve to a detached context
// whose push() silently does nothing. WHY a context and not props?  A: the scene tree is deep
// (core, satellites, edges all need it).
// 'use client': context + hooks.
"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
// Activity store (persisted past runs) and lastRunFor(entries, agent) to get an agent's latest run.
import { useActivityStore, lastRunFor, type AgentKey } from "@/lib/activity-store";

// The three agent nodes shown in 3D.
export type SatelliteKey = "health" | "log" | "backup";

// Severity -> colour: ok mint, warn amber, crit red; idle = cyan.
const SEVERITY_COLOR: Record<string, string> = { ok: "#34f5c5", warn: "#ffc56b", crit: "#ff6b81" };
const IDLE_COLOR = "#5ac8ff";

// Where a click on each node navigates (Run page, auto-start).
const ROUTES: Record<SatelliteKey, string> = {
  health: "/run?tab=health&autorun=1",
  log: "/run?tab=log&autorun=1",
  backup: "/run?tab=backup&autorun=1",
};

// AgentVisualState: colour, severity and label of one node.
interface AgentVisualState {
  color: string;
  severity: "ok" | "warn" | "crit" | "idle";
  label: string;
}

// What the context provides.
interface OrchestrationActivityValue {
  agents: Record<SatelliteKey, AgentVisualState>;
  hoveredAgent: SatelliteKey | null;
  setHoveredAgent: (key: SatelliteKey | null) => void;
  clickedAgent: SatelliteKey | null;
  triggerClick: (key: SatelliteKey) => void;
  anyActive: boolean;
}

// Context with a null default (the hook below throws if used outside the provider).
const OrchestrationActivityContext = createContext<OrchestrationActivityValue | null>(null);

// Node labels.
const LABELS: Record<SatelliteKey, string> = { health: "System Health", log: "Log Analyzer", backup: "Backup & DR" };

// Provider: owns hovered/clicked state and computes the colours.
export function OrchestrationActivityProvider({
  children,
  navigate,
}: {
  children: ReactNode;
  /** Passed down from a non-lazily-loaded ancestor rather than calling useRouter() here —
   * useRouter() called from deep inside a next/dynamic(ssr:false)+Suspense tree can resolve
   * to a detached router context whose .push() silently no-ops instead of throwing. */
  navigate: (path: string) => void;
}) {
  // Subscribe to the stored run entries (re-renders when a run is added).
  const entries = useActivityStore((s) => s.entries);
  const [hoveredAgent, setHoveredAgent] = useState<SatelliteKey | null>(null);
  const [clickedAgent, setClickedAgent] = useState<SatelliteKey | null>(null);

  // Derive each agent's visual state from its latest run.
  const agents = useMemo(() => {
    const build = (key: AgentKey): AgentVisualState => {
      const last = lastRunFor(entries, key);
      // No run yet -> idle colour.
      if (!last) return { color: IDLE_COLOR, severity: "idle", label: LABELS[key as SatelliteKey] };
      return {
        color: SEVERITY_COLOR[last.severity] ?? IDLE_COLOR,
        severity: (last.severity as "ok" | "warn" | "crit") ?? "idle",
        label: LABELS[key as SatelliteKey],
      };
    };
    return { health: build("health"), log: build("log"), backup: build("backup") };
  }, [entries]);

  // triggerClick: mark the node clicked now, navigate to its Run page after 1.4 s (so the pulse
  // animation is seen).
  function triggerClick(key: SatelliteKey) {
    setClickedAgent(key);
    setTimeout(() => {
      setClickedAgent(null);
      navigate(ROUTES[key]);
    }, 1400);
  }

  // The context value.
  const value: OrchestrationActivityValue = {
    agents,
    hoveredAgent,
    setHoveredAgent,
    clickedAgent,
    triggerClick,
    // anyActive: used to brighten the core.
    anyActive: hoveredAgent !== null || clickedAgent !== null,
  };

  return (
    <OrchestrationActivityContext.Provider value={value}>
      {children}
    </OrchestrationActivityContext.Provider>
  );
}

// Hook: read the context, or throw a clear error if used outside the provider.
export function useOrchestrationActivity() {
  const ctx = useContext(OrchestrationActivityContext);
  if (!ctx) throw new Error("useOrchestrationActivity must be used within OrchestrationActivityProvider");
  return ctx;
}
