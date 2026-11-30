// =====================================================================================
// FILE: src/components/dashboard/orchestration-canvas.tsx  -  THE INTERACTIVE "ORCHESTRATOR + 3
// AGENTS" DIAGRAM (SVG with SMIL animation)
// =====================================================================================
// KEYWORDS: pure SVG scene (viewBox 720 x 390), <use href> to reuse paths, SMIL animations
// (<animate>, <animateMotion>, <mpath>) for sparks travelling along edges, hover/click state,
// colour driven by the LAST RUN's severity from the Zustand store, router.push after a 1.4 s click
// animation, spread props helper (gProps).
// INTERACTION: hover a node -> electric edge + sparks; click -> flash ring, then navigate to
// /run?tab=<agent>&autorun=1 which auto-runs that agent.
// 'use client': state, store and router.
"use client";

// useState for hover/click state.
import { useState } from "react";
// useRouter for the delayed navigation.
import { useRouter } from "next/navigation";
// History store and the agent key type.
import { useActivityStore, type AgentKey } from "@/lib/activity-store";

// Which three outer nodes exist.
type HoverNode = "health" | "log" | "backup";

/* Backup & DR at cy=300, generous gap from Orchestrator (bottom at 196) */
// EDGE_D: the SVG path for each wire from the orchestrator (360,150) to its node (cubic Bezier
// `C`).
const EDGE_D = {
  health: "M360 150 C 270 150 220 86 168 86",
  log:    "M360 150 C 470 150 510 86 560 86",
  backup: "M360 150 C 360 210 360 268 360 300",
} as const;

// EDGE_ID: ids of the <path> elements in <defs> that <use> and <mpath> reference.
const EDGE_ID = { health: "#e1", log: "#e2", backup: "#e3" } as const;
// Severity -> colour used for edges and sparks.
const SEVERITY_COLOR: Record<string, string> = { ok: "#34f5c5", warn: "#FFC56B", crit: "#FF6B81" };
// Fallback colour when the agent has never run.
const IDLE_COLOR = "#34F5C5";

// eColor: the edge colour for a node = colour of its last run's severity (or the idle colour).
function eColor(key: HoverNode, entries: ReturnType<typeof useActivityStore.getState>["entries"]) {
  // entries is newest-first, so the first match is the latest run.
  const last = entries.find((e) => e.agentKey === key);
  return last ? (SEVERITY_COLOR[last.severity] ?? IDLE_COLOR) : IDLE_COLOR;
}
// ringClass: CSS class for the ring around the node (ring-ok / ring-warn / ring-crit / ring-idle).
function ringClass(key: AgentKey, entries: ReturnType<typeof useActivityStore.getState>["entries"]) {
  const last = entries.find((e) => e.agentKey === key);
  if (!last) return "ring-idle";
  return last.severity === "crit" ? "ring-crit" : last.severity === "warn" ? "ring-warn" : "ring-ok";
}
// subLabel: the caption under the node = last outcome label, or a default hint.
function subLabel(key: AgentKey, fallback: string, entries: ReturnType<typeof useActivityStore.getState>["entries"]) {
  return entries.find((e) => e.agentKey === key)?.outcomeLabel ?? fallback;
}

/* Linear spark — line segment that zips along edge path tangentially */
// Spark: ONE glowing line segment that travels along an edge path forever.
function Spark({ pathId, dur, begin, color }: { pathId: string; dur: number; begin: number; color: string }) {
  // RENDER: a <line> with a drop-shadow glow; <animateMotion> moves it along the path referenced by
  // <mpath>; rotate='auto' keeps it tangent to the curve.
  return (
    <line x1="-7" y1="0" x2="7" y2="0" stroke={color} strokeWidth="2" strokeLinecap="round"
      style={{ filter: `drop-shadow(0 0 5px ${color}) drop-shadow(0 0 2px #fff)` }}>
      {/* SMIL motion animation: duration, start delay, repeat forever. */}
      <animateMotion dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" rotate="auto">
        {/* mpath = 'motion path': points at the path element to follow. */}
        <mpath href={pathId} />
      </animateMotion>
    </line>
  );
}

/* Burst particles from node centre on hover/click */
// Sparks: an 8-ray burst from a node centre (hover / click effect).
function Sparks({ cx, cy, color }: { cx: number; cy: number; color: string }) {
  // RENDER: a fragment of 8 lines, one per 45 degrees.
  return <>
    {/* Array.from({length: 8}) creates 8 slots to map over. */}
    {Array.from({ length: 8 }).map((_, i) => {
      // Angle in radians (i x 45 degrees).
      const angle = (i * 45 * Math.PI) / 180;
      // End point of the ray = centre + 56 units in that direction (cos for x, sin for y).
      const tx = cx + Math.cos(angle) * 56, ty = cy + Math.sin(angle) * 56;
      // Per-ray start delay for a ripple.
      const d = i * 0.07;
      return (
        <line key={i} style={{ filter: `drop-shadow(0 0 4px ${color})` }}>
          {/* Each <animate> animates one attribute of the line (start/end x and y, colour, */}
          {/* thickness) so the ray shoots outward and fades. */}
          <animate attributeName="x1" from={cx} to={tx} dur="0.68s" begin={`${d}s`} repeatCount="indefinite" />
          <animate attributeName="y1" from={cy} to={ty} dur="0.68s" begin={`${d}s`} repeatCount="indefinite" />
          <animate attributeName="x2" from={cx + Math.cos(angle) * 10} to={tx} dur="0.68s" begin={`${d}s`} repeatCount="indefinite" />
          <animate attributeName="y2" from={cy + Math.sin(angle) * 10} to={ty} dur="0.68s" begin={`${d}s`} repeatCount="indefinite" />
          <animate attributeName="stroke" values={`${color};transparent`} dur="0.68s" begin={`${d}s`} repeatCount="indefinite" />
          <animate attributeName="stroke-width" values="2;0" dur="0.68s" begin={`${d}s`} repeatCount="indefinite" />
        </line>
      );
    })}
  </>;
}

/* Active edge: glowing dashes + dense linear sparks */
// ElectricEdge: the active-wire effect = fast marching dashes + a train of sparks.
function ElectricEdge({ nodeKey, color }: { nodeKey: HoverNode; color: string }) {
  // DUR = time for one spark to cross; COUNT = how many sparks are staggered along the edge.
  const DUR = 0.34, COUNT = 10;
  return <>
    {/* The dashed wire; the CSS `electric-dash` animation (in globals.css) moves the dashes */}
    {/* very fast to look like current. */}
    <path d={EDGE_D[nodeKey]} fill="none" stroke={color} strokeWidth="2" strokeDasharray="5 4"
      strokeLinecap="round"
      style={{ filter: `drop-shadow(0 0 5px ${color})`, animation: "electric-dash 0.10s linear infinite" }} />
    {/* COUNT sparks, each starting a fraction (DUR / COUNT) later than the previous one - a */}
    {/* dense stream. */}
    {Array.from({ length: COUNT }).map((_, i) => (
      <Spark key={i} pathId={EDGE_ID[nodeKey]} dur={DUR} begin={i * (DUR / COUNT)} color={color} />
    ))}
  </>;
}

// OrchestrationCanvas: no props.
export function OrchestrationCanvas() {
  // Run history for colouring.
  const entries = useActivityStore((s) => s.entries);
  // activeNode = node under the mouse.
  const [activeNode, setActiveNode] = useState<HoverNode | null>(null);
  // clickedNode = node just clicked (flash ring) before navigation.
  const [clickedNode, setClickedNode] = useState<HoverNode | null>(null);
  const router = useRouter();

  // handleClick: play the flash for 1.4 s, then navigate.
  function handleClick(key: HoverNode) {
    // Deep links that auto-run the matching agent on the /run page.
    const routes: Record<HoverNode, string> = {
      health: "/run?tab=health&autorun=1",
      log:    "/run?tab=log&autorun=1",
      backup: "/run?tab=backup&autorun=1",
    };
    // Start the click animation.
    setClickedNode(key);
    // After 1400 ms clear it and navigate. (NOTE: the timer is not cancelled on unmount.)
    setTimeout(() => { setClickedNode(null); router.push(routes[key]); }, 1400);
  }

  // gProps(key): returns the event handlers + style for a node group so each node can do `<g
  // {...gProps('health')}>` (DRY).
  function gProps(key: HoverNode) {
    // Colour for this node from its last run.
    const color = eColor(key, entries);
    // Active = hovered or just clicked.
    const isActive = activeNode === key || clickedNode === key;
    return {
      onMouseEnter: () => setActiveNode(key),
      onMouseLeave: () => setActiveNode(null),
      onClick:      () => handleClick(key),
      style: {
        cursor: "pointer",
        // Glow = a CSS drop-shadow filter when active.
        filter: isActive
          ? `drop-shadow(0 0 20px ${color}) drop-shadow(0 0 40px ${color}55)`
          : "none",
        transition: "filter 0.22s",
      } as React.CSSProperties,
    };
  }

  // The three edge colours.
  const hC = eColor("health", entries);
  const lC = eColor("log",    entries);
  const bC = eColor("backup", entries);

  // RENDER: one responsive SVG (width 100%, height auto) containing wires, sparks, the centre node
  // and three outer nodes.
  return (
    <div className="orch-canvas rise rise-d1 py-2">
      {/* The SVG; role='img' + aria-label describe it for screen readers. */}
      <svg viewBox="0 0 720 390" role="img"
        aria-label="Orchestration graph — hover or click a node to activate it"
        className="block h-auto w-full">
        {/* <defs>: the three edge paths with ids, referenced by <use> and <mpath>. */}
        <defs>
          <path id="e1" d={EDGE_D.health} />
          <path id="e2" d={EDGE_D.log}    />
          <path id="e3" d={EDGE_D.backup} />
        </defs>

        {/* Ambient edges */}
        {/* Ambient edges: the three wires, dimmed (22%) when another node is active. */}
        {(["health","log","backup"] as HoverNode[]).map((k, i) => (
          <use key={k} href={`#e${i+1}`} className="edge"
            style={{ opacity: activeNode && activeNode !== k ? 0.22 : 1, transition: "opacity 0.3s" }} />
        ))}

        {/* Ambient slow linear sparks (always visible — one per edge) */}
        {/* Always-on slow sparks, one per edge, staggered start times. */}
        <Spark pathId="#e1" dur={2.6} begin={0}    color={hC} />
        <Spark pathId="#e2" dur={2.6} begin={0.9}  color={lC} />
        <Spark pathId="#e3" dur={2.6} begin={0.45} color={bC} />

        {/* Active electricity overlays */}
        {/* Active edge: the electric effect appears only for the hovered node. */}
        {activeNode === "health" && <ElectricEdge nodeKey="health" color={hC} />}
        {activeNode === "log"    && <ElectricEdge nodeKey="log"    color={lC} />}
        {activeNode === "backup" && <ElectricEdge nodeKey="backup" color={bC} />}

        {/* Click flash rings */}
        {/* Click flash rings (only for the node that was clicked). */}
        {clickedNode === "health" && <circle cx="138" cy="86"  r="58" fill="none" stroke={hC} strokeWidth="3" style={{ animation: "hover-ring-pulse 0.28s ease-in-out infinite", filter: `drop-shadow(0 0 18px ${hC})` }} />}
        {clickedNode === "log"    && <circle cx="582" cy="86"  r="58" fill="none" stroke={lC} strokeWidth="3" style={{ animation: "hover-ring-pulse 0.28s ease-in-out infinite", filter: `drop-shadow(0 0 18px ${lC})` }} />}
        {clickedNode === "backup" && <circle cx="360" cy="300" r="58" fill="none" stroke={bC} strokeWidth="3" style={{ animation: "hover-ring-pulse 0.28s ease-in-out infinite", filter: `drop-shadow(0 0 18px ${bC})` }} />}

        {/* ── Orchestrator center ── */}
        {/* ORCHESTRATOR (centre): a card circle, a pulsing ring (r 46->54->46 forever via */}
        {/* SMIL), a crosshair glyph, title and sub-title. */}
        <g style={{ filter: activeNode ? "drop-shadow(0 0 24px #3E9CFF) drop-shadow(0 0 48px #3E9CFF44)" : "none", transition: "filter 0.3s" }}>
          <circle cx="360" cy="150" r="46" className="node-card center" />
          <circle cx="360" cy="150" r="46" fill="none" stroke="var(--brand)" strokeWidth="1" opacity="0.4">
            <animate attributeName="r" values="46;54;46" dur="3s" repeatCount="indefinite" />
            <animate attributeName="opacity" values=".4;0;.4" dur="3s" repeatCount="indefinite" />
          </circle>
          <path className="nicon-c" d="M360 138v-6M360 168v6M348 150h-6M372 150h6" />
          <circle cx="360" cy="150" r="5" fill="none" stroke="#fff" strokeWidth="1.8" />
          <text x="360" y="210" textAnchor="middle" className="ntitle">Orchestrator</text>
          <text x="360" y="226" textAnchor="middle" className="nsub">router · supervisor</text>
        </g>

        {/* ── System Health (top-left) ── */}
        {/* ntitle at y=148 (86+62), nsub at y=164 — well clear of hover ring at r=52 bottom=138 */}
        {/* SYSTEM HEALTH node (top-left): `{...gProps('health')}` adds hover/click handlers */}
        {/* and glow. Inside: card circle, status ring (colour from the last run), hover ring */}
        {/* + sparks when active, the icon path, labels. */}
        <g {...gProps("health")}>
          <circle cx="138" cy="86" r="36" className="node-card" />
          <circle cx="138" cy="86" r="40" className={ringClass("health", entries)} />
          {(activeNode === "health" || clickedNode === "health") && <>
            <circle cx="138" cy="86" r="50" fill="none" stroke={hC} strokeWidth="1.5"
              style={{ animation: "hover-ring-pulse 0.9s ease-in-out infinite", filter: `drop-shadow(0 0 8px ${hC})` }} />
            <Sparks cx={138} cy={86} color={hC} />
          </>}
          <path className="nicon" d="M124 86h5l3 7 4-14 3 7h5" />
          <text x="138" y="150" textAnchor="middle" className="ntitle">System Health</text>
          <text x="138" y="165" textAnchor="middle" className="nsub">{subLabel("health","cpu·mem·disk",entries)}</text>
        </g>

        {/* ── Log Analyzer (top-right) ── */}
        {/* LOG ANALYZER node (top-right): same structure with its own position, colour and */}
        {/* icon. */}
        <g {...gProps("log")}>
          <circle cx="582" cy="86" r="36" className="node-card" />
          <circle cx="582" cy="86" r="40" className={ringClass("log", entries)} />
          {(activeNode === "log" || clickedNode === "log") && <>
            <circle cx="582" cy="86" r="50" fill="none" stroke={lC} strokeWidth="1.5"
              style={{ animation: "hover-ring-pulse 0.9s ease-in-out infinite", filter: `drop-shadow(0 0 8px ${lC})` }} />
            <Sparks cx={582} cy={86} color={lC} />
          </>}
          <path className="nicon" d="M576 76h9l3 3v15h-12zM585 76v3h3M579 88h6M579 92h4" />
          <text x="582" y="150" textAnchor="middle" className="ntitle">Log Analyzer</text>
          <text x="582" y="165" textAnchor="middle" className="nsub">{subLabel("log","reads logs",entries)}</text>
        </g>

        {/* ── Backup & DR (bottom-center, cy=300, huge gap from orchestrator) ── */}
        {/* Top of node: 300-36=264, bottom of orchestrator: 150+46=196, gap = 68px */}
        {/* BACKUP & DR node (bottom-centre). */}
        <g {...gProps("backup")}>
          <circle cx="360" cy="300" r="36" className="node-card" />
          <circle cx="360" cy="300" r="40" className={ringClass("backup", entries)} />
          {(activeNode === "backup" || clickedNode === "backup") && <>
            <circle cx="360" cy="300" r="50" fill="none" stroke={bC} strokeWidth="1.5"
              style={{ animation: "hover-ring-pulse 0.9s ease-in-out infinite", filter: `drop-shadow(0 0 8px ${bC})` }} />
            <Sparks cx={360} cy={300} color={bC} />
          </>}
          <ellipse cx="360" cy="292" rx="11" ry="3.5" className="nicon" />
          <path className="nicon" d="M349 292v12c0 1.9 5 3.3 11 3.3s11-1.4 11-3.3v-12" />
          <text x="360" y="355" textAnchor="middle" className="ntitle">Backup &amp; DR</text>
          <text x="360" y="371" textAnchor="middle" className="nsub">{subLabel("backup","backup·dr",entries)}</text>
        </g>
      </svg>
    </div>
  );
}
