// =====================================================================================
// FILE: src/components/run/mascot-console.tsx  -  THE PRE-RUN "CHAT RAIL + ROBOT" SCREEN (what you
// see before an agent has run)
// =====================================================================================
// KEYWORDS: presentational + light local state (the command text), controlled input, Enter-to-
// submit, suggestion chips, Zustand selector for recent history, framer-motion (staggered
//           entrance, idle float), inline SVG generated from maths (THREADS / RINGS), CSS group-
// hover (`group/robot`), next/image (priority + unoptimized), accessibility (aria-hidden, alt='').
// LAYOUT: LEFT rail = a chat-like panel (header, greeting bubble, the agent's plan, a command box,
// 'Recent' history). RIGHT = the robot illustration with suggestion bubbles beside it.
// FLOW: the user types (or clicks a suggestion) -> submit() -> onRun(query) -> the parent (run-
// page-client) calls the agent's run().
// 'use client': local state, event handlers and animation.
"use client";

// useState for the command box text.
import { useState } from "react";
// next/image: optimised image component (used for the robot).
import Image from "next/image";
// framer-motion: motion.div for entrance / float animations.
import { motion } from "framer-motion";
import { CornerDownLeft, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
// Zustand store: the run history (`entries`) plus label/colour lookups per agent.
import { useActivityStore, AGENT_LABELS, AGENT_COLOR } from "@/lib/activity-store";
// timeAgo: formats a timestamp like '3m ago' for the Recent list.
import { timeAgo } from "@/lib/format";

// WHY the robot half has no fill (cross-Q): so the page's constellation backdrop shows through and
// the figure stands in the same sky instead of on a plate; the opaque left rail carries all the
// small text that must stay legible.
/** The pre-run state of the console: a chat rail on the left, the robot on the right.
 *
 * The robot's half has a hairline and no fill. That is the point of it — the constellation
 * backdrop reads straight through, so the figure stands in the page's own sky rather than on
 * a plate cut out of it. Everything that has to stay legible (the thread, the input, the
 * history) lives in the left rail, which is opaque enough to carry small text; the right half
 * carries nothing but the figure and the things it says, both of which survive a starfield.
 *
 * The rail is modelled on the editor chat panels — VS Code, Cursor: a titled panel, a thread,
 * a composer boxed at the bottom with its context chips beside the send button, and history
 * under a rule. It reads as somewhere you talk to a machine, which is what it is.
 */
// Props: display info (agentName, color, plan, suggestions), behaviour flags (acceptsQuery,
// requireQuery), the callback onRun and the loading flag.
export function MascotConsole({
  agentName,
  color,
  greeting,
  plan,
  suggestions,
  acceptsQuery,
  // requireQuery defaults to false: specialists can start with an empty command; the orchestrator
  // needs text to route.
  requireQuery = false,
  onRun,
  loading,
}: {
  agentName: string;
  color: string;
  /** Overrides the opening line. The default reads "assist with <agent>", which is right for a
   *  named specialist and wrong for the orchestrator — you do not want help *with* it. */
  greeting?: string;
  plan: string;
  suggestions: string[];
  acceptsQuery: boolean;
  /** The three specialists run their playbook with or without a query, so an empty command bar
   *  is a valid way to start them. The orchestrator has nothing to route without one. */
  requireQuery?: boolean;
  onRun: (query?: string) => void;
  loading?: boolean;
}) {
  // command = the text in the input box (controlled input).
  const [command, setCommand] = useState("");
  // Latest 3 history entries from the global store (selector + slice(0, 3)).
  const entries = useActivityStore((s) => s.entries).slice(0, 3);

  // submit(text?): called by Enter, the Run button and suggestion clicks.
  function submit(text?: string) {
    // Ignore clicks while a run is already in progress.
    if (loading) return;
    // Only the health agent takes a query; for the others the query is forced to an empty string.
    const query = acceptsQuery ? (text ?? command).trim() : "";
    // The orchestrator needs a non-empty query; bail out if it is missing.
    if (requireQuery && !query) return;
    // Send the trimmed query up (or undefined = run the default playbook)...
    onRun(query || undefined);
    // ...and clear the box.
    setCommand("");
  }

  // Reusable Tailwind class string for the small 'chip' labels.
  const chip =
    "rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-faint";

  // RENDER OVERVIEW: 2-column grid on large screens (380px rail + flexible stage), stacked on small
  // screens.
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,380px)_1fr] lg:items-stretch">
      {/* ── Left: the chat rail ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col overflow-hidden rounded-[18px] border border-white/[0.05] bg-[rgba(6,9,14,0.86)] backdrop-blur-xl">
        {/* Rail header: a glowing dot in the agent's colour, the agent name and a */}
        {/* Ready/Running status. */}
        <div className="flex items-center gap-2.5 border-b border-white/[0.06] px-4 py-3">
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ background: color, boxShadow: `0 0 9px ${color}` }}
          />
          <span className="font-heading text-[13.5px] font-semibold leading-none">{agentName}</span>
          <span className="ml-auto font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">
            {loading ? "Running" : "Ready"}
          </span>
        </div>

        {/* Thread */}
        {/* Thread area: a chat-bubble greeting, then the plan as a 'system line'. */}
        <div className="flex-1 space-y-3 px-4 py-4">
          <div className="rounded-[14px] rounded-tl-sm border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5">
            <p className="text-[13px] leading-relaxed">
              {/* Greeting: a custom `greeting` prop wins (the orchestrator uses its own), */}
              {/* otherwise 'How can I assist with <agent> today?'. */}
              {greeting ?? (
                <>
                  How can I assist with{" "}
                  <span className="font-semibold" style={{ color }}>
                    {agentName}
                  </span>{" "}
                  today?
                </>
              )}
            </p>
          </div>

          {/* The agent's standing plan, as the system line an editor panel would print before
              it does anything. It is the same string the reasoning trace opens with, so what
              you are told here and what you watch happen are not two separate claims. */}
          <p className="border-l border-white/10 pl-3 font-mono text-[10.5px] leading-relaxed text-faint">
            {plan}
          </p>
        </div>

        {/* Composer */}
        {/* Composer: a boxed input with chips and a Run button. The border/shadow use the */}
        {/* agent colour (`${color}33` = the colour at ~20% opacity as hex alpha). */}
        <div className="px-4 pb-4">
          <div
            className="rounded-[14px] border bg-[rgba(3,5,10,0.92)] p-2.5"
            style={{ borderColor: `${color}33`, boxShadow: `0 0 26px -16px ${color}` }}
          >
            {/* Command input: controlled value; Enter submits; disabled for agents that take */}
            {/* no query (fixed playbook) or while running. */}
            <input
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              disabled={!acceptsQuery || loading}
              placeholder={acceptsQuery ? `Ask ${agentName} anything…` : "Fixed playbook — no query needed"}
              aria-label="Command"
              className="h-9 w-full min-w-0 bg-transparent px-1 font-mono text-[12.5px] text-foreground placeholder:text-faint focus:outline-none disabled:cursor-not-allowed"
            />

            {/* Chip row + Run button on one line (the button is pushed right with ml-auto). */}
            <div className="mt-1.5 flex items-center gap-1.5">
              {/* Chips tell the user which agent and whether a free query is allowed. */}
              <span className={chip}>{agentName}</span>
              <span className={chip}>{acceptsQuery ? "free query" : "fixed"}</span>

              {/* Run button: disabled while loading, or when a query is required but empty. */}
              {/* Icon switches to a spinner while running. */}
              <Button
                type="button"
                onClick={() => submit()}
                disabled={loading || (requireQuery && !command.trim())}
                size="sm"
                className="ml-auto h-7 shrink-0 gap-1.5 px-2.5 text-[12px] text-[#0c0f14]"
                style={{ background: `linear-gradient(135deg, ${color}, #ffffff40)`, boxShadow: `0 10px 24px -12px ${color}` }}
              >
                {loading ? <RefreshCw className="animate-spin" size={13} /> : <Send size={13} />}
                Run
              </Button>
            </div>
          </div>

          {/* Keyboard hint: 'Enter to run'. */}
          <div className="mt-2 flex items-center gap-1.5 pl-1 font-mono text-[9.5px] text-faint">
            <CornerDownLeft size={11} />
            to run
          </div>
        </div>

        {/* History, the way an editor panel keeps its past sessions under a rule. */}
        {/* History block: last 3 runs from the persisted store. */}
        <div className="border-t border-white/[0.06] px-4 py-3">
          <div className="mb-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint">Recent</div>
          {/* Empty state vs list (ternary on the array length). */}
          {entries.length === 0 ? (
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Nothing yet. Run an agent and its result lands here.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {/* One <li> per entry: coloured dot, agent label, relative time. key={e.id} = */}
              {/* stable unique id. */}
              {entries.map((e) => (
                <li key={e.id} className="flex items-center gap-2.5 rounded-lg px-1 py-1.5 transition-colors hover:bg-white/5">
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ background: AGENT_COLOR[e.agentKey], boxShadow: `0 0 7px ${AGENT_COLOR[e.agentKey]}` }}
                  />
                  <span className="min-w-0 flex-1 truncate text-[11.5px]">{AGENT_LABELS[e.agentKey]}</span>
                  <span className="shrink-0 font-mono text-[10px] text-faint">{timeAgo(e.timestamp)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ── Right: the robot, standing in the page's own sky ─────────────────────────────── */}
      {/* Deliberately no background fill and no blur: the constellation behind the page is the
          fill. A `bg-*` here, however faint, would cut a rectangle out of the sky and put the
          figure back on a plate.
          `overflow-hidden` is what lets the thread halo work — the web is drawn far wider than
          the card and the rounded rect crops it, so the threads read as running on past the
          edge rather than as a diagram that happens to fit. */}
      {/* RIGHT HALF: `group/robot` is a NAMED Tailwind group - children use `group- */}
      {/* hover/robot:` to react when the cursor is over this card (the thread halo glows). */}
      <div className="group/robot relative flex min-h-[400px] items-center justify-center overflow-hidden rounded-[24px] border border-white/[0.045] px-6 py-8 sm:px-8">
        {/* The pair is capped and centred rather than spread across the whole card. Left to
            fill, the bubbles drift to the far edge and stop reading as something the figure
            beside them is saying. */}
        {/* Centred, width-capped row: the robot and the suggestion bubbles side by side on */}
        {/* large screens. */}
        <div className="flex w-full max-w-[660px] flex-col items-center gap-6 lg:flex-row lg:items-center lg:gap-5">
          {/* The robot illustration with a coloured bloom; `thinking` makes the glow pulse */}
          {/* while an agent runs. */}
          <RobotStage color={color} thinking={loading} />

          {/* What the agent offers to do. Only actionable for the one that takes a query;
              elsewhere they narrate the fixed playbook it will run regardless. */}
          {/* Suggestion bubbles column. */}
          <div className="flex w-full min-w-0 flex-col items-center gap-2.5 lg:max-w-[336px] lg:items-end">
          {/* One animated bubble per suggestion: staggered entrance (`delay: 0.2 + i * */}
          {/* 0.1`). When the agent accepts a query the bubble is a clickable button that */}
          {/* submits that text; otherwise it is plain text narrating the fixed playbook. */}
          {suggestions.map((s, i) => {
            // Shared bubble styling stored in a variable and used by both branches.
            const bubble =
              "max-w-full rounded-[16px] rounded-br-md border border-white/[0.10] bg-[rgba(8,12,18,0.72)] px-4 py-2.5 text-left text-[13px] text-foreground/90 backdrop-blur-md";
            return (
              <motion.div
                key={s}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.1, duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
                style={{ boxShadow: `0 14px 30px -20px ${color}` }}
                className="max-w-full rounded-[16px] rounded-br-md"
              >
                {/* Ternary: clickable button vs static text bubble. */}
                {acceptsQuery ? (
                  <button
                    type="button"
                    onClick={() => submit(s)}
                    disabled={loading}
                    className={`${bubble} block transition-all hover:-translate-y-0.5 hover:border-white/20 hover:bg-[rgba(12,18,26,0.85)] disabled:opacity-50`}
                  >
                    {s}
                  </button>
                ) : (
                  <div className={bubble}>{s}</div>
                )}
              </motion.div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The web of threads the robot stands in front of.
 *
 * The page's constellation runs behind this card for real, but a fixed backdrop cannot be
 * aimed: its sphere sits wherever the viewport happens to be, and the robot moves with the
 * scroll, so the two only ever line up at one scroll offset. Drawing a local web instead means
 * the convergence point is *defined* as the robot's back and stays there — the threads read as
 * coming out of the figure at every size and every scroll position, which is the whole effect.
 *
 * It is a deliberate echo of the backdrop rather than a copy: same long sagging curves, same
 * faint wireframe sphere, so the card looks like a close-up of the sky behind it and not like a
 * second graphic that happens to share a page.
 */
// HALO_R = radius of the decorative ellipses in SVG units.
const HALO_R = 380;

/** Precomputed once at module load, not per render. `Math.random()` here would be a purity
 *  violation and would also redraw a different web on every state change. */
// THREADS: an array of SVG path strings computed ONCE at module load (not per render). It uses
// sin/cos with irrational multipliers instead of Math.random(), so it is deterministic and pure
// (React Compiler rule) - the web looks the same on every render.
const THREADS = Array.from({ length: 14 }, (_, i) => {
  // The angular jitter matters: on an even division the threads leave the body at identical
  // intervals and the whole thing reads as a starburst rather than as cabling.
  // Angle for thread i: even spacing plus a sine jitter, so the lines do not form a regular
  // starburst.
  const a = (i / 14) * Math.PI * 2 + 0.19 + 0.17 * Math.sin(i * 4.1);
  // bowK = per-thread curvature amount.
  const bowK = Math.sin(i * 12.9898);
  // Started well out from the middle so there is no pinpoint every line converges on.
  // Start radius (away from the centre) and end radius (far out) per thread.
  const start = 66 + 92 * Math.abs(Math.cos(i * 7.233));
  const end = 430 + 240 * Math.abs(Math.sin(i * 2.37));
  // Start and end points from polar -> cartesian coordinates (x = cos a * r, y = sin a * r).
  const x0 = Math.cos(a) * start;
  const y0 = Math.sin(a) * start;
  const x1 = Math.cos(a) * end;
  const y1 = Math.sin(a) * end;
  // Bowed along the normal so the threads sag like cabling instead of firing out as a starburst.
  // Control-point offset along the NORMAL of the line so the curve sags like a cable.
  const nx = -Math.sin(a) * 215 * bowK;
  const ny = Math.cos(a) * 215 * bowK;
  // Path string: M = move to start, Q = quadratic Bezier with one control point, then the end
  // point.
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} Q ${((x0 + x1) / 2 + nx).toFixed(1)} ${((y0 + y1) / 2 + ny).toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
});

/** Nested ellipses at a shared width — a wireframe globe seen edge-on, the way the backdrop's
 *  sphere reads. */
// Relative heights of the nested ellipses (a wireframe globe seen edge-on).
const RINGS = [0.3, 0.58, 0.84, 1];

// ThreadHalo: the decorative SVG web behind the robot (aria-hidden, pointer-events-none).
function ThreadHalo({ color }: { color: string }) {
  return (
    // Huge SVG (420% of the card, centred) so the web runs past the card edges; `overflow-hidden`
    // on the parent crops it.
    <svg
      aria-hidden
      viewBox="-620 -620 1240 1240"
      className="pointer-events-none absolute left-1/2 top-[52%] aspect-square w-[420%] -translate-x-1/2 -translate-y-1/2"
    >
      {/* <defs>/<filter>: a Gaussian blur filter used to make the glow layer. */}
      <defs>
        <filter id="halo-bloom" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      {/* The glow, off until you hover the card. Same geometry, blurred and thickened. */}
      {/* Glow layer: the same paths + ellipses, blurred; invisible until the card is hovered */}
      {/* (group-hover raises opacity). */}
      <g
        filter="url(#halo-bloom)"
        stroke={color}
        fill="none"
        strokeWidth={2}
        className="opacity-0 transition-opacity duration-700 group-hover/robot:opacity-[0.26]"
      >
        {THREADS.map((d) => (
          <path key={d} d={d} vectorEffect="non-scaling-stroke" />
        ))}
        {RINGS.map((k) => (
          <ellipse key={k} cx={0} cy={0} rx={HALO_R} ry={HALO_R * k} vectorEffect="non-scaling-stroke" />
        ))}
      </g>

      {/* The threads themselves — barely there at rest, so the card still reads as open sky. */}
      {/* Crisp thread paths, barely visible at rest. */}
      <g
        stroke={color}
        fill="none"
        strokeWidth={0.8}
        strokeLinecap="round"
        className="opacity-[0.16] transition-opacity duration-700 group-hover/robot:opacity-[0.36]"
      >
        {THREADS.map((d) => (
          <path key={d} d={d} vectorEffect="non-scaling-stroke" />
        ))}
      </g>

      {/* Crisp ellipses (the globe rings). */}
      <g
        stroke={color}
        fill="none"
        strokeWidth={0.7}
        className="opacity-[0.11] transition-opacity duration-700 group-hover/robot:opacity-[0.24]"
      >
        {RINGS.map((k) => (
          <ellipse key={k} cx={0} cy={0} rx={HALO_R} ry={HALO_R * k} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}

/** The robot on its stage: an agent-tinted bloom behind it, a pool of light under it, and a
 * slow idle float between the two.
 *
 * The figure itself is a fixed teal render, so the specialist you have loaded is carried by
 * the light around it rather than by recolouring the art — hue-rotating a hand-graded asset
 * per tab would drag it off the palette four different ways.
 *
 * The float moves only the image. The bloom and the floor pool stay put, which is what sells
 * the height: a shadow that rises with the thing casting it reads as a sticker sliding around.
 */
// RobotStage: bloom behind, light pool under, floating robot image.
function RobotStage({ color, thinking }: { color: string; thinking?: boolean }) {
  return (
    <div className="relative w-[230px] shrink-0 sm:w-[268px] lg:w-[300px]">
      {/* Bloom: a blurred radial gradient in the agent colour; it pulses (opacity + scale */}
      {/* keyframes, repeat: Infinity) while `thinking`. */}
      <motion.div
        aria-hidden
        className="absolute left-1/2 top-[46%] aspect-square w-[155%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
        style={{ background: `radial-gradient(circle, ${color}2b, transparent 62%)` }}
        animate={thinking ? { opacity: [0.75, 1, 0.75], scale: [1, 1.05, 1] } : { opacity: 1, scale: 1 }}
        transition={thinking ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 }}
      />

      {/* The thread web, drawn between the bloom and the robot. */}
      <ThreadHalo color={color} />

      {/* Pool of light on the floor. The asset already fades out at its bottom edge, so this
          reads as the figure standing in it rather than as a disc pasted behind its feet. */}
      {/* Floor light pool (flat blurred ellipse) - stays still while the robot floats, which */}
      {/* sells the height. */}
      <div
        aria-hidden
        className="absolute inset-x-[16%] bottom-[4%] h-6 rounded-[50%] blur-lg"
        style={{ background: `radial-gradient(ellipse at center, ${color}66, transparent 72%)` }}
      />

      {/* Idle float: y keyframes [0, -12, 0] loop forever; faster when thinking. */}
      <motion.div
        animate={{ y: [0, -12, 0] }}
        transition={{ duration: thinking ? 2.8 : 5.4, repeat: Infinity, ease: "easeInOut" }}
        className="relative"
      >
        <Image
          src="/media/images/hero/mascot.webp"
          /* Decorative: the chat rail beside this already names the agent you are talking to,
             so announcing the figure again only adds noise to a screen reader. */
          alt=""
          width={556}
          height={598}
          priority
          /* Served as-is: `scripts/extract-robot.mjs` already emits exactly what the page needs
             — cropped, graded, alpha-matted WebP — and the optimizer returned it three-channel
             with the alpha stripped, which painted the robot's frame as a black square. */
          unoptimized
          className="h-auto w-full"
        />
      </motion.div>
    </div>
  );
}
