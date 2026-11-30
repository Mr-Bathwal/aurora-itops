// =====================================================================================
// FILE: src/components/orchestrator/logic-flow-canvas.tsx  -  THE ORCHESTRATION GRAPH: agent tiles
// wired through a central 'logic' node
// =====================================================================================
// KEYWORDS: HTML tiles positioned by PERCENT over an SVG edge layer that shares one coordinate
// space (W x H), data-driven NODES / EDGES, hover 'focus' (isolate the branch), `routedTo` prop
// (highlight the branch the live orchestrator actually picked), SVG SMIL animation (<animate>,
// <animateMotion>),
//           framer-motion floating tiles, responsive fallback (stacked list below md), aspect-ratio
// container.
// 'use client': hover state + animation.
"use client";

// useState for the hovered node.
import { useState } from "react";
// next/image: the circuit-board background plate.
import Image from "next/image";
// framer-motion for the node tiles.
import { motion } from "framer-motion";
// The illustrated agent icon and its name type.
import { AgentIcon, type AgentIconName } from "@/components/agents/agent-icon";
import { cn } from "@/lib/utils";

// WHY a fixed coordinate space (cross-Q): tiles are positioned in % of W x H and the SVG uses the
// same viewBox, so HTML tiles and SVG wires always line up at any container size. The container
// carries the matching aspect ratio.
/** Nodes and edges are laid out in this fixed coordinate space; the container carries the
 * matching aspect ratio so percentage-positioned tiles line up with the SVG edge layer. */
// Logical canvas size: 1000 x 560.
const W = 1000;
const H = 560;

// The five node ids (a string-literal union => typos are compile errors).
export type NodeId = "health" | "log" | "logic" | "backup" | "disk";

// FlowNode: id, icon name, title, sub-title and the centre position in canvas units.
type FlowNode = {
  id: NodeId;
  icon: AgentIconName;
  label: string;
  sub: string;
  x: number;
  y: number;
};

// NODES: two input agents (health, log), the central LOGIC router, and two outputs (backup, disk).
const NODES: FlowNode[] = [
  { id: "health", icon: "health", label: "System Health Agent", sub: "cpu · memory · disk", x: 168, y: 132 },
  { id: "log", icon: "log", label: "Log Analyzer Agent", sub: "read_log_file", x: 168, y: 424 },
  { id: "logic", icon: "logic", label: "Logic: IF > 3 Errors", sub: "router · supervisor", x: 500, y: 278 },
  { id: "backup", icon: "backup", label: "Backup & DR", sub: "create_backup · check_dr", x: 832, y: 132 },
  { id: "disk", icon: "disk", label: "Disk Auditor", sub: "verify · report", x: 832, y: 424 },
];

// FlowEdge: from/to node, the SVG path `d`, a colour, a label chip ('IF'/'THEN') and the label
// position.
type FlowEdge = {
  from: NodeId;
  to: NodeId;
  d: string;
  color: string;
  label: string;
  /** Where the label sits, in canvas coordinates. */
  lx: number;
  ly: number;
};

// EDGES: four curved wires: health->logic, log->logic, logic->backup, logic->disk. `M x y C c1 c2
// end` = move then cubic Bezier.
const EDGES: FlowEdge[] = [
  {
    from: "health",
    to: "logic",
    d: "M255 158 C 340 190, 372 232, 424 262",
    color: "#34f5c5",
    label: "IF",
    lx: 300,
    ly: 205,
  },
  {
    from: "log",
    to: "logic",
    d: "M255 400 C 340 372, 372 328, 424 296",
    color: "#5ac8ff",
    label: "IF",
    lx: 300,
    ly: 358,
  },
  {
    from: "logic",
    to: "backup",
    d: "M576 262 C 640 230, 690 190, 748 158",
    color: "#2f7fe0",
    label: "IF",
    lx: 690,
    ly: 205,
  },
  {
    from: "logic",
    to: "disk",
    d: "M576 296 C 640 328, 690 372, 748 400",
    color: "#7bd9ff",
    label: "THEN",
    lx: 690,
    ly: 358,
  },
];

// Node: one agent tile. `dimmed` fades it when another branch is focused; `active` scales it up;
// `onHover` reports enter/leave.
function Node({
  node,
  dimmed,
  active,
  onHover,
}: {
  node: FlowNode;
  dimmed: boolean;
  active: boolean;
  onHover: (id: NodeId | null) => void;
}) {
  // The logic node is drawn larger (the hub).
  const isHub = node.id === "logic";
  // RENDER: an absolutely-positioned animated wrapper; left/top in % of the canvas,
  // `-translate-x/y-1/2` centres it on the point.
  return (
    <motion.div
      className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
      style={{ left: `${(node.x / W) * 100}%`, top: `${(node.y / H) * 100}%` }}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: dimmed ? 0.35 : 1, scale: active ? 1.06 : 1 }}
      transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
    >
      {/* Idle float: y keyframes [0, -6, 0] looping forever; the duration depends on x so */}
      {/* tiles do not bob in unison. */}
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 5 + node.x / 400, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* The agent's illustrated icon (larger for the hub); `live` glows when active. */}
        <AgentIcon name={node.icon} size={isHub ? 112 : 100} live={active} />
      </motion.div>
      {/* Caption: title + mono sub-title. */}
      <div className="mt-2 max-w-[170px] text-center">
        <div className="font-heading text-[13px] font-semibold leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
          {node.label}
        </div>
        <div className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-faint">{node.sub}</div>
      </div>
    </motion.div>
  );
}

// WHAT IT DOES: hovering a node isolates the paths it participates in; `routedTo` lights up the
// branch the real orchestrator picked.
/** The orchestration graph: illustrated agent tiles wired through a central logic node,
 * over a circuit-board plate. Hovering a node isolates the paths it participates in;
 * `routedTo` lights up the branch the live orchestrator actually picked. */
// LogicFlowCanvas props: optional routedTo node id.
export function LogicFlowCanvas({ routedTo }: { routedTo?: NodeId | null }) {
  // hover = the node under the mouse.
  const [hover, setHover] = useState<NodeId | null>(null);
  // focus = hover wins, else the routed node, else nothing (null = show everything).
  const focus = hover ?? routedTo ?? null;

  // An edge is lit when nothing is focused or it touches the focused node.
  function edgeLit(e: FlowEdge) {
    return !focus || e.from === focus || e.to === focus;
  }
  // A node is lit when nothing is focused, it IS the focus, or an edge connects it to the focus.
  function nodeLit(id: NodeId) {
    if (!focus) return true;
    if (id === focus) return true;
    return EDGES.some((e) => (e.from === focus && e.to === id) || (e.to === focus && e.from === id));
  }

  // RENDER: dark rounded card > background image + gradients > (md+) the graph | (below md) a
  // stacked list | a legend.
  return (
    <div className="relative overflow-hidden rounded-[20px] border border-white/10 bg-[#04050c]">
      {/* Circuit plate */}
      {/* Circuit-board macro photo as a dim background plate (`fill` + `priority`). */}
      <Image
        src="/media/images/hero/circuit-macro.jpg"
        alt=""
        fill
        sizes="(min-width: 1024px) 70vw, 100vw"
        className="object-cover opacity-40"
        priority
      />
      {/* Blue radial glow and a vertical dark gradient over the plate for contrast. */}
      <div className="absolute inset-0 bg-[radial-gradient(65%_60%_at_50%_45%,rgba(62,156,255,0.22),transparent_70%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#04050c]/70 via-[#04050c]/40 to-[#04050c]/90" />

      {/* Graph — fixed aspect ratio keeps tiles aligned to the SVG coordinate space */}
      {/* THE GRAPH (md and up): aspect-ratio box = W / H so the SVG and the percent- */}
      {/* positioned tiles share a coordinate space. */}
      <div className="relative hidden md:block" style={{ aspectRatio: `${W} / ${H}` }}>
        {/* SVG edge layer (aria-hidden: decorative). */}
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" fill="none" aria-hidden>
          {/* <defs>: one glow filter per edge (blur + merge keeps the sharp line on top of */}
          {/* its own blur). */}
          <defs>
            {EDGES.map((e) => (
              <filter key={e.from + e.to} id={`glow-${e.from}-${e.to}`} x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="4" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            ))}
          </defs>

          {/* Draw every edge. */}
          {EDGES.map((e) => {
            // Is this edge in focus?
            const lit = edgeLit(e);
            return (
              // Group per edge; faded to 16% when not lit.
              <g key={`${e.from}-${e.to}`} opacity={lit ? 1 : 0.16} style={{ transition: "opacity 0.3s" }}>
                {/* Wide faint path = the soft halo under the wire. */}
                <path d={e.d} stroke={e.color} strokeWidth="9" opacity="0.14" strokeLinecap="round" />
                {/* The wire: dashed, coloured, with a glow filter; its stroke-dashoffset */}
                {/* animates (SMIL <animate>) so the dashes MARCH along the path. */}
                <path
                  id={`path-${e.from}-${e.to}`}
                  d={e.d}
                  stroke={e.color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="10 8"
                  filter={`url(#glow-${e.from}-${e.to})`}
                >
                  {/* SMIL animation: from 36 to 0 over 1.4 s, repeating - the 'flow' effect. */}
                  <animate attributeName="stroke-dashoffset" from="36" to="0" dur="1.4s" repeatCount="indefinite" />
                </path>
                {/* A white dot travelling along the path (animateMotion) only on lit edges. */}
                {lit && (
                  <circle r="4" fill="#fff">
                    <animateMotion dur="2.6s" repeatCount="indefinite" path={e.d} />
                    <animate attributeName="opacity" values="0;1;1;0" dur="2.6s" repeatCount="indefinite" />
                  </circle>
                )}
                {/* Edge label chip */}
                {/* Label chip: a rounded rect sized from the label length + the text. */}
                <rect
                  x={e.lx - (e.label.length * 5 + 12)}
                  y={e.ly - 13}
                  width={e.label.length * 10 + 24}
                  height="26"
                  rx="8"
                  fill="#05060f"
                  stroke={e.color}
                  strokeOpacity="0.5"
                />
                {/* Label text ('IF' / 'THEN'). */}
                <text
                  x={e.lx}
                  y={e.ly + 5}
                  textAnchor="middle"
                  fill={e.color}
                  fontSize="13"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                  letterSpacing="1"
                >
                  {e.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* The HTML tiles, one per node, positioned over the SVG. */}
        {NODES.map((n) => (
          <Node key={n.id} node={n} dimmed={!nodeLit(n.id)} active={focus === n.id} onHover={setHover} />
        ))}
      </div>

      {/* Stacked fallback for narrow screens — the curved edge layer doesn't survive a
          phone-width canvas, so the same chain reads top-to-bottom instead. */}
      {/* Stacked list (hidden from md up). */}
      <div className="relative flex flex-col items-center gap-3 px-4 py-8 md:hidden">
        {/* One row per node with a connector line between rows (not after the last). */}
        {NODES.map((n, i) => (
          <div key={n.id} className="flex w-full max-w-xs flex-col items-center">
            <div className="flex w-full items-center gap-3 rounded-[20px] border border-white/10 bg-black/50 p-3 backdrop-blur-md">
              <AgentIcon name={n.icon} size={54} />
              <div className="min-w-0">
                <div className="truncate font-heading text-[13px] font-semibold">{n.label}</div>
                <div className="truncate font-mono text-[9.5px] uppercase tracking-[0.12em] text-faint">{n.sub}</div>
              </div>
            </div>
            {i < NODES.length - 1 && <div className="h-5 w-px bg-gradient-to-b from-brand to-cyan" />}
          </div>
        ))}
      </div>

      {/* Legend hint (hidden on small screens). */}
      {/* Legend */}
      <div className={cn("absolute bottom-3 left-4 hidden gap-4 font-mono text-[10px] uppercase tracking-[0.14em] text-faint md:flex")}>
        <span>Hover a tile to isolate its branch</span>
      </div>
    </div>
  );
}
