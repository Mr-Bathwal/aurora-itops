// FILE: src/components/agents/agent-catalog.ts - THE AGENT ROSTER AS DATA (name, icon, colour,
// blurb, whether it is wired to a real endpoint, two display meters)
// KEYWORDS: static typed data, a tuple type for exactly-two meters, `runnable: RunnableAgent |
// null` (live vs standby), single source of truth consumed by the /agents page and FleetCard.
// HONEST NOTE: the meter values (e.g. 'Coverage 96', 'Confidence 88') are DEMO numbers hard-coded
// here, not live measurements. Only the first three agents (health, log, backup) call real backend
// endpoints; the other five are 'standby' tiles.
// Type-only import of the icon-name union (no runtime cost).
import type { AgentIconName } from "@/components/agents/agent-icon";
// RunnableAgent = 'health' | 'log' | 'backup' (the agents that have a backend endpoint).
import type { RunnableAgent } from "@/hooks/use-run-agent";

// CatalogAgent: the shape of one roster entry.
export type CatalogAgent = {
  // key = unique id (used as the React key).
  key: string;
  name: string;
  // Which illustrated icon to draw (see agent-icon.tsx).
  icon: AgentIconName;
  /** Accent used for the card's border glow and meters. */
  // Accent colour for the card's glow and meters.
  color: string;
  blurb: string;
  // `runnable` set = this agent can be run; null = standby (not deployed).
  /** Set when the agent is wired to a live backend endpoint; standby agents leave this null. */
  runnable: RunnableAgent | null;
  /** Two readouts rendered as meters on the card face. */
  // TUPLE type [A, B]: exactly two meters, in order (not 'any number').
  meters: [{ label: string; value: number }, { label: string; value: number }];
};

// WHY a data file (cross-Q): the UI is a pure function of this list - adding an agent is adding an
// object, no JSX changes.
/** The deployed fleet. Three agents call real endpoints; the rest are provisioned tiles
 * that report their standby posture rather than pretending to run. */
// The roster. Order = display order.
export const AGENT_CATALOG: CatalogAgent[] = [
  // Live agent 1: System Health.
  {
    key: "health",
    name: "System Health",
    icon: "health",
    color: "#34f5c5",
    blurb: "Watches CPU, memory, disk, and network in real time — flags trouble before it pages anyone.",
    runnable: "health",
    meters: [
      { label: "Coverage", value: 96 },
      { label: "Confidence", value: 88 },
    ],
  },
  // Live agent 2: Log Analyzer.
  {
    key: "log",
    name: "Log Analyzer",
    icon: "log",
    color: "#5ac8ff",
    blurb: "Reads logs so nobody has to. Counts errors and warnings, surfaces what actually matters.",
    runnable: "log",
    meters: [
      { label: "Log status", value: 74 },
      { label: "Signal", value: 81 },
    ],
  },
  // Live agent 3: Backup & DR.
  {
    key: "backup",
    name: "Backup & DR",
    icon: "backup",
    color: "#2f7fe0",
    blurb: "Creates timestamped backups and checks disaster-recovery status on demand.",
    runnable: "backup",
    meters: [
      { label: "Snapshots", value: 92 },
      { label: "DR posture", value: 69 },
    ],
  },
  // Standby (runnable: null): Network Sentinel - also drawn as STANDBY in the remediation graph.
  {
    key: "sentinel",
    name: "Network Sentinel",
    icon: "sentinel",
    color: "#3e9cff",
    blurb: "Holds the perimeter — watches open ports, egress spikes, and unexpected inbound traffic.",
    runnable: null,
    meters: [
      { label: "Perimeter", value: 84 },
      { label: "Anomalies", value: 12 },
    ],
  },
  // Standby: Disk Auditor.
  {
    key: "disk-auditor",
    name: "Disk Auditor",
    icon: "disk",
    color: "#7bd9ff",
    blurb: "Audits volumes for capacity cliffs, SMART warnings, and directories that grow without limit.",
    runnable: null,
    meters: [
      { label: "Volumes", value: 61 },
      { label: "Headroom", value: 38 },
    ],
  },
  // Standby: Mesh Router.
  {
    key: "mesh",
    name: "Mesh Router",
    icon: "network",
    color: "#5fe3d8",
    blurb: "Maps service-to-service traffic and reroutes around degraded links before latency lands.",
    runnable: null,
    meters: [
      { label: "Routes", value: 78 },
      { label: "Latency", value: 24 },
    ],
  },
  // Standby: Diagnostics.
  {
    key: "diagnostics",
    name: "Diagnostics",
    icon: "diagnostics",
    color: "#43d9a8",
    blurb: "Correlates vitals against recent deploys to explain why a box started behaving badly.",
    runnable: null,
    meters: [
      { label: "Baselines", value: 88 },
      { label: "Drift", value: 31 },
    ],
  },
  // Standby: Reaction Engine.
  {
    key: "reactor",
    name: "Reaction Engine",
    icon: "reacting",
    color: "#8fb8ff",
    blurb: "Executes the remediation chosen upstream, then verifies the fix actually held.",
    runnable: null,
    meters: [
      { label: "Playbooks", value: 70 },
      { label: "Verified", value: 94 },
    ],
  },
];
