// =====================================================================================
// FILE: src/components/auto-remediate/remediation-graph.tsx  -  THE ANIMATED "CHAIN" DIAGRAM (hand-
// drawn SVG) FOR AUTO-REMEDIATION
// =====================================================================================
// KEYWORDS: inline SVG scene with a fixed viewBox (scales to any width), data-driven nodes/edges
// (NODES, EDGES arrays), time-ordered 'BEATS' (delay = beat x STEP), framer-motion animating SVG
// attributes,
//           `pathLength={1}` + strokeDasharray/strokeDashoffset to move a 'packet of light' along a
// curve, useInView(once) to start when scrolled into view, useReducedMotion (accessibility), re-
// keying (`key={replayToken}`) to REPLAY an animation.
// WHAT IT SHOWS: Log Analyzer -> Decision Router -> (Backup & DR | Network Sentinel | Disk Auditor)
// -> Chain Supervisor -> Verdict. This mirrors the LangGraph graph in backend/auto_ops.py.
// HONEST NOTE (kept visible in the UI): only Log Analyzer, Router, Backup & DR and Chain Supervisor
// are 'live'. Network Sentinel and Disk Auditor are 'standby' (lanes the router can fan out to but
// with no endpoint yet) and are drawn with a STANDBY chip, not a green pip.
// 'use client': animation hooks and browser observers.
"use client";

// useRef for the in-view wrapper.
import { useRef } from "react";
// framer-motion: motion.* SVG elements, useInView (visible?) and useReducedMotion (does the OS ask
// for less motion?).
import { motion, useInView, useReducedMotion } from "framer-motion";
// Lucide icons used inside the nodes.
import { DatabaseBackup, FileSearch, HardDrive, Network, ShieldCheck, Waypoints } from "lucide-react";

/** The auto-remediation graph, told as a light travelling through it.
 *
 // WHY drawn SVG and not an exported image (cross-Q): one viewBox scales cleanly at every width,
 // the labels stay real selectable text, and renaming a stage needs no re-export.
 * Drawn rather than rendered: one fixed viewBox scales cleanly at every width, the labels
 * stay real text, and nothing has to be re-exported when a stage is renamed.
 *
 // THE STORY RUNS ON BEATS: a node lights on its beat; an edge carries a light packet on the beat
 // BEFORE the node it feeds - so the eye moves left to right and the graph reads as a sequence.
 * The story runs on beats. A node is lit on its beat, an edge carries a packet of light on
 * the beat before the node it feeds — so the eye is pulled left to right and the graph reads
 * as a sequence rather than as a diagram that happens to be animated. Peak halo is 0.34
 * opacity: bright enough to read as light in the room, dim enough that seven of them lit at
 * once is still a dark page.
 *
 * `replayToken` re-keys the animated layer, which remounts it and replays the story. That is
 * how a live run re-lights the graph: bump the token when the request goes out.
 */

// Logical SVG canvas size (units, not pixels): 1600 x 880.
const VB = { w: 1600, h: 880 };
// Node box size (128 units).
const NODE = 128;
// STEP: seconds per beat (animation delay = beat x STEP).
const STEP = 0.58; // seconds per beat
// GLOW: peak halo opacity - kept mild so seven lit nodes still leave a dark page.
const GLOW = 0.34; // peak halo opacity — mild, per the brief
// REST: halo opacity once the beat has passed.
const REST = 0.17; // what the halo settles back to once the beat has passed

// Node status: 'live' (wired to a real endpoint) or 'standby'.
type Status = "live" | "standby";

// GraphNode: position (x, y), beat (when it lights), texts, status and the icon component.
type GraphNode = {
  id: string;
  x: number;
  y: number;
  beat: number;
  label: string;
  sub: string;
  status: Status;
  icon: typeof FileSearch;
};

// Stages that exist in auto_ops.py plus two lanes the router is designed to fan out to but which
// are not wired up yet (STANDBY).
/* Everything here is a stage that exists in `auto_ops.py`, plus the two lanes the router is
 * built to fan out to but which are not wired to endpoints yet. Those carry a STANDBY chip
 * rather than a green pip — a diagram that shows an agent running when it cannot run is
 * worse than one that admits the lane is empty. */
// NODES: the data for every node. beat 0 = first; Backup/Sentinel/Disk share beat ~4 with tiny
// offsets (4.14, 4.28) so they light in a quick cascade.
const NODES: GraphNode[] = [
  {
    id: "ingest",
    x: 148, y: 430, beat: 0,
    label: "Log Analyzer",
    sub: "diagnostic intake",
    status: "live",
    icon: FileSearch,
  },
  {
    id: "router",
    x: 475, y: 430, beat: 2,
    label: "Decision Router",
    sub: "supervisor · if / then",
    status: "live",
    icon: Waypoints,
  },
  {
    id: "backup",
    x: 900, y: 148, beat: 4,
    label: "Backup & DR",
    sub: "create_backup · check_dr",
    status: "live",
    icon: DatabaseBackup,
  },
  {
    id: "sentinel",
    x: 900, y: 430, beat: 4.14,
    label: "Network Sentinel",
    sub: "ports · egress",
    status: "standby",
    icon: Network,
  },
  {
    id: "disk",
    x: 900, y: 712, beat: 4.28,
    label: "Disk Auditor",
    sub: "capacity · SMART",
    status: "standby",
    icon: HardDrive,
  },
  {
    id: "chain",
    x: 1245, y: 430, beat: 6,
    label: "Chain Supervisor",
    sub: "reads the whole chain",
    status: "live",
    icon: ShieldCheck,
  },
];

// EDGES: each wire as an SVG path string. `M x y` = move to, `L` = straight line, `C` = cubic
// Bezier curve (two control points then the end). `dashed` = the first wire is dotted.
const EDGES: { id: string; d: string; beat: number; dashed?: boolean }[] = [
  { id: "in-rt", d: "M 208 430 L 330 430", beat: 1, dashed: true },
  { id: "rt-bk", d: "M 620 345 C 706 345, 748 148, 836 148", beat: 3 },
  { id: "rt-sn", d: "M 620 430 L 836 430", beat: 3.14 },
  { id: "rt-dk", d: "M 620 515 C 706 515, 748 712, 836 712", beat: 3.28 },
  { id: "bk-ch", d: "M 964 148 C 1062 148, 1092 352, 1181 402", beat: 5 },
  { id: "sn-ch", d: "M 964 430 L 1181 430", beat: 5.14 },
  { id: "dk-ch", d: "M 964 712 C 1062 712, 1092 508, 1181 458", beat: 5.28 },
  { id: "ch-vd", d: "M 1309 430 L 1436 430", beat: 7 },
];

// Final beat: the verdict check-mark.
const VERDICT_BEAT = 8;

// Accent colour per status.
const ACCENT: Record<Status, string> = { live: "#34f5c5", standby: "#5f7d9c" };

// Ports: tiny pins on a node's edges - purely decorative detail that makes a rounded square read as
// hardware.
/** Three port pins down a node's left edge and one on its right, as on the reference art.
 * Purely decorative, but it is the detail that makes a rounded square read as hardware. */
// Ports props: the node centre.
function Ports({ x, y }: { x: number; y: number }) {
  // Half the node size, to offset from the centre.
  const half = NODE / 2;
  // RENDER: an aria-hidden group of small rects.
  return (
    <g aria-hidden>
      {/* Three pins down the LEFT edge (offsets -34, 0, +34). */}
      {[-34, 0, 34].map((dy) => (
        <rect key={dy} x={x - half - 3} y={y + dy - 7} width={4} height={14} rx={2} fill="#3d4c5e" />
      ))}
      {/* One pin on the RIGHT edge. */}
      <rect x={x + half - 1} y={y - 7} width={4} height={14} rx={2} fill="#3d4c5e" />
    </g>
  );
}

// RemediationGraph: `replayToken` (default 0) is bumped by the page on each run to replay the
// story.
export function RemediationGraph({ replayToken = 0 }: { replayToken?: number }) {
  // Ref to the wrapper (for the visibility check).
  const wrap = useRef<HTMLDivElement>(null);
  // `once: true`: becomes true the first time the wrapper is 120px inside the viewport and stays
  // true.
  const inView = useInView(wrap, { once: true, margin: "-120px" });
  // true when the user's OS asks for reduced motion (accessibility).
  const reduced = useReducedMotion();

  // WHY (cross-Q): with reduced motion the choreography is skipped - the graph just appears lit,
  // i.e. the information without the animation.
  // With reduced motion the story is not told — the graph simply arrives lit, which is the
  // information without the choreography.
  // lit = animate now? (immediately for reduced motion, otherwise once in view).
  const lit = reduced || inView;
  // delayFor(beat): seconds to wait before this beat (0 for reduced motion).
  const delayFor = (beat: number) => (reduced ? 0 : beat * STEP);

  // RENDER: scrollable wrapper (min-width 860px so it scrolls horizontally on phones instead of
  // shrinking illegibly) containing ONE <svg>.
  return (
    <div ref={wrap} className="w-full overflow-x-auto">
      {/* The SVG: viewBox fixes the coordinate system; role='img' + aria-label give screen */}
      {/* readers a text description of the whole diagram. */}
      <svg
        viewBox={`0 0 ${VB.w} ${VB.h}`}
        className="h-auto w-full min-w-[860px]"
        role="img"
        aria-label="The auto-remediation chain: the Log Analyzer feeds a decision router, which fans out to Backup & DR and two standby lanes, and every lane returns to a chain supervisor that issues the verdict."
      >
        {/* <defs>: reusable definitions (blur filters for the glow, a face gradient, a */}
        {/* radial orb gradient) referenced elsewhere by url(#id). */}
        <defs>
          {/* Blur filter for big halos (feGaussianBlur = Gaussian blur, stdDeviation = */}
          {/* amount). */}
          <filter id="ar-halo" x="-70%" y="-70%" width="240%" height="240%">
            <feGaussianBlur stdDeviation="18" />
          </filter>
          <filter id="ar-halo-sm" x="-90%" y="-90%" width="280%" height="280%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          {/* Dark vertical gradient used as every node's face. */}
          <linearGradient id="ar-face" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#111823" />
            <stop offset="100%" stopColor="#0a0f16" />
          </linearGradient>
          {/* Radial gradient for the intake orb. */}
          <radialGradient id="ar-orb">
            <stop offset="0%" stopColor="#8ffbe2" />
            <stop offset="55%" stopColor="#1d6f68" />
            <stop offset="100%" stopColor="#0b1a1e" />
          </radialGradient>
        </defs>

        {/* Re-keying on the token remounts every animated child, which replays the story. */}
        {/* THE REPLAY TRICK: changing this group's `key` makes React UNMOUNT and REMOUNT */}
        {/* everything inside, so all initial->animate transitions run again. */}
        <g key={replayToken}>
          {/* ── Wires ─────────────────────────────────────────────────────────────────── */}
          {/* WIRES: for each edge draw three layers. */}
          {EDGES.map((e) => {
            // Delay for this edge from its beat.
            const delay = delayFor(e.beat);
            return (
              <g key={e.id}>
                {/* The wire at rest — always visible, so the graph is legible before the
                    story runs and after it has passed. */}
                {/* Layer 1: the wire at rest (dim) - always visible so the graph is readable */}
                {/* before and after the story. */}
                <path
                  d={e.d}
                  fill="none"
                  stroke="#243040"
                  strokeWidth={2}
                  strokeDasharray={e.dashed ? "7 9" : undefined}
                  strokeLinecap="round"
                />
                {/* The wire once the current has reached it. */}
                {/* Layer 2: the same path in bright teal that fades in (opacity keyframes */}
                {/* [0, .85, .4]) when the current reaches it. */}
                <motion.path
                  d={e.d}
                  fill="none"
                  stroke="#34f5c5"
                  strokeWidth={2}
                  strokeDasharray={e.dashed ? "7 9" : undefined}
                  strokeLinecap="round"
                  initial={{ opacity: 0 }}
                  animate={lit ? { opacity: [0, 0.85, 0.4] } : { opacity: 0 }}
                  transition={{ delay, duration: 1.1, times: [0, 0.45, 1], ease: "easeOut" }}
                />
                {/* The packet. `pathLength={1}` normalises every wire to the same clock, so
                    a long curve and a short straight take the same time to traverse — the
                    beat stays even whatever the geometry. */}
                {/* Layer 3: the travelling PACKET of light (skipped with reduced motion). */}
                {!reduced && (
                  // `pathLength={1}` NORMALISES every path to length 1, so `strokeDasharray='0.13
                  // 0.87'` always means 'a 13% dash then an 87% gap'. Animating strokeDashoffset
                  // from 0.13 to -0.87 slides that dash from the start to the end of the curve in
                  // the SAME time for a long curve and a short line.
                  <motion.path
                    d={e.d}
                    fill="none"
                    pathLength={1}
                    stroke="#c8fff2"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeDasharray="0.13 0.87"
                    initial={{ strokeDashoffset: 0.13, opacity: 0 }}
                    animate={lit ? { strokeDashoffset: -0.87, opacity: [0, 1, 1, 0] } : { opacity: 0 }}
                    transition={{
                      delay,
                      duration: 0.95,
                      ease: "easeInOut",
                      opacity: { delay, duration: 0.95, times: [0, 0.1, 0.75, 1] },
                    }}
                  />
                )}
              </g>
            );
          })}

          {/* ── The intake orb ────────────────────────────────────────────────────────── */}
          {/* INTAKE ORB (Log Analyzer): a blurred circle that pulses (opacity [0, GLOW, */}
          {/* REST]) on beat 0, then two crisp circles on top. */}
          <motion.circle
            cx={148} cy={430} r={62} fill="#34f5c5" filter="url(#ar-halo)"
            initial={{ opacity: 0 }}
            animate={lit ? { opacity: [0, GLOW, REST] } : { opacity: 0 }}
            transition={{ delay: delayFor(0), duration: 1.3, times: [0, 0.4, 1] }}
          />
          <circle cx={148} cy={430} r={54} fill="url(#ar-orb)" stroke="#2b4a52" strokeWidth={1.5} />
          <circle cx={148} cy={430} r={54} fill="none" stroke="#5ffbdf" strokeWidth={1} opacity={0.25} />

          {/* ── Router shell ──────────────────────────────────────────────────────────── */}
          {/* ROUTER SHELL: a larger rounded rectangle with the same glow-then-settle halo, */}
          {/* on beat 2. */}
          <motion.rect
            x={330} y={250} width={290} height={360} rx={26} fill="#34f5c5" filter="url(#ar-halo)"
            initial={{ opacity: 0 }}
            animate={lit ? { opacity: [0, GLOW, REST] } : { opacity: 0 }}
            transition={{ delay: delayFor(2), duration: 1.3, times: [0, 0.4, 1] }}
          />
          <rect x={330} y={250} width={290} height={360} rx={26} fill="url(#ar-face)" stroke="#2f6f74" strokeWidth={1.5} />

          {/* The router's own branch glyph: one input fanning into three guarded outputs. */}
          {/* The router's own glyph: one input line splitting into three outputs. */}
          <g stroke="#7f8ca0" strokeWidth={2} fill="none" strokeLinecap="round">
            <path d="M 452 430 L 470 430" />
            <path d="M 470 430 C 500 430, 505 345, 536 345" />
            <path d="M 470 430 L 536 430" />
            <path d="M 470 430 C 500 430, 505 515, 536 515" />
          </g>
          {/* Three 'IF' labels, one per output branch. */}
          {[345, 430, 515].map((y) => (
            <text key={y} x={556} y={y + 4} className="font-mono" fontSize={17} fill="#8d9bb0">
              IF
            </text>
          ))}
          {/* Waypoints icon drawn inside the shell (`translate` moves it into place). */}
          <g transform="translate(388 406)">
            <Waypoints width={44} height={44} stroke="#98a6ba" strokeWidth={1.6} />
          </g>

          {/* ── Agent + supervisor nodes ──────────────────────────────────────────────── */}
          {/* OTHER NODES: every node except the two hand-drawn ones is rendered by this map */}
          {/* over the NODES data. */}
          {NODES.filter((n) => n.id !== "ingest" && n.id !== "router").map((n) => {
            // Per-node values: half-size, animation delay, accent colour, icon component.
            const half = NODE / 2;
            const delay = delayFor(n.beat);
            const accent = ACCENT[n.status];
            const Icon = n.icon;
            return (
              <g key={n.id}>
                {/* Halo behind the node: standby nodes glow at half strength. */}
                <motion.rect
                  x={n.x - half} y={n.y - half} width={NODE} height={NODE} rx={24}
                  fill={accent} filter="url(#ar-halo)"
                  initial={{ opacity: 0 }}
                  animate={lit ? { opacity: [0, n.status === "live" ? GLOW : GLOW * 0.5, n.status === "live" ? REST : REST * 0.5] } : { opacity: 0 }}
                  transition={{ delay, duration: 1.3, times: [0, 0.4, 1] }}
                />
                {/* Node face (rounded square) - border colour teal for live, grey for */}
                {/* standby. */}
                <rect
                  x={n.x - half} y={n.y - half} width={NODE} height={NODE} rx={24}
                  fill="url(#ar-face)" stroke={n.status === "live" ? "#2f6f74" : "#2a3646"} strokeWidth={1.5}
                />
                {/* Decorative port pins. */}
                <Ports x={n.x} y={n.y} />
                {/* The node's icon, centred. */}
                <g transform={`translate(${n.x - 26} ${n.y - 26})`}>
                  <Icon width={52} height={52} stroke={n.status === "live" ? "#b9f6e8" : "#8fa4bd"} strokeWidth={1.4} />
                </g>

                {/* Status pip — green only where the lane actually reaches an endpoint. */}
                {/* STATUS PIP: live = a solid green dot with its own glow; standby = an */}
                {/* empty grey ring. WHY (cross-Q): a diagram that shows an agent running */}
                {/* when it cannot run is worse than one that admits the lane is empty. */}
                {n.status === "live" ? (
                  <>
                    <motion.circle
                      cx={n.x + half - 20} cy={n.y - half + 20} r={11} fill="#4ade80" filter="url(#ar-halo-sm)"
                      initial={{ opacity: 0 }}
                      animate={lit ? { opacity: [0, 0.8, 0.45] } : { opacity: 0 }}
                      transition={{ delay, duration: 1.3, times: [0, 0.4, 1] }}
                    />
                    <circle cx={n.x + half - 20} cy={n.y - half + 20} r={6} fill="#4ade80" />
                  </>
                ) : (
                  <circle cx={n.x + half - 20} cy={n.y - half + 20} r={6} fill="none" stroke="#5f7d9c" strokeWidth={1.5} />
                )}

                {/* Node name text (SVG <text> stays real, selectable text). */}
                <text x={n.x} y={n.y + half + 40} textAnchor="middle" className="font-heading" fontSize={26} fontWeight={600} fill="#e7edf5">
                  {n.label}
                </text>
                {/* Sub-label: for standby nodes it is prefixed with 'standby ·'. */}
                <text x={n.x} y={n.y + half + 68} textAnchor="middle" className="font-mono" fontSize={17} fill={n.status === "live" ? "#7d8ea4" : "#5f7d9c"}>
                  {n.status === "live" ? n.sub : `standby · ${n.sub}`}
                </text>
              </g>
            );
          })}

          {/* ── Verdict ───────────────────────────────────────────────────────────────── */}
          {/* VERDICT: a blue halo circle on the last beat, the circle itself... */}
          <motion.circle
            cx={1470} cy={430} r={44} fill="#3e9cff" filter="url(#ar-halo)"
            initial={{ opacity: 0 }}
            animate={lit ? { opacity: [0, GLOW + 0.08, REST + 0.06] } : { opacity: 0 }}
            transition={{ delay: delayFor(VERDICT_BEAT), duration: 1.4, times: [0, 0.4, 1] }}
          />
          <circle cx={1470} cy={430} r={34} fill="#0f1b2b" stroke="#3e9cff" strokeWidth={2} />
          {/* ...and a check-mark path that DRAWS itself (animating `pathLength` from 0 to */}
          {/* 1). */}
          <motion.path
            d="M 1454 430 L 1465 441 L 1487 419"
            fill="none" stroke="#6fc0ff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={lit ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
            transition={{ delay: delayFor(VERDICT_BEAT) + 0.15, duration: 0.5, ease: "easeOut" }}
          />

          {/* ── Labels for the two hand-drawn nodes ───────────────────────────────────── */}
          {/* Text labels for the two hand-drawn nodes (Log Analyzer, Decision Router) and */}
          {/* the Verdict. */}
          <text x={148} y={534} textAnchor="middle" className="font-heading" fontSize={26} fontWeight={600} fill="#e7edf5">
            Log Analyzer
          </text>
          <text x={148} y={562} textAnchor="middle" className="font-mono" fontSize={17} fill="#7d8ea4">
            diagnostic intake
          </text>

          <text x={475} y={664} textAnchor="middle" className="font-heading" fontSize={26} fontWeight={600} fill="#e7edf5">
            Decision Router
          </text>
          <text x={475} y={692} textAnchor="middle" className="font-mono" fontSize={17} fill="#7d8ea4">
            supervisor · if / then
          </text>

          <text x={1470} y={512} textAnchor="middle" className="font-heading" fontSize={26} fontWeight={600} fill="#e7edf5">
            Verdict
          </text>
        </g>
      </svg>
    </div>
  );
}
