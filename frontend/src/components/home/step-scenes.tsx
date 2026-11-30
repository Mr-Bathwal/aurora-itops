// =====================================================================================
// FILE: src/components/home/step-scenes.tsx  -  THREE LOOPING MINI-ANIMATIONS inside the step cards
// of the landing page (typing a request / routing to an agent / fix-then-verify pipeline)
// =====================================================================================
// KEYWORDS: a single integer 'tick' drives every scene (useTick: setInterval every 60 ms, modulo
// total), scenes are pure functions of the tick (no per-part animation state), `active` flag so
// loops only run while on screen, derived booleans (armed/sent/routing/matched/done/running), cubic
// Bezier maths for the moving dot, lucide-react icons, Tailwind arbitrary values.
// CROSS-Q: WHY a tick and not CSS keyframes?  A: scenes need logic (typing text, which stage is
// done) and every part stays in sync because they all read the same number; resetting one integer
// restarts the whole loop. WHY not Lottie?  A: the comment above - tokens/colours stay live and the
// mockups can mirror the real product vocabulary. WHY setState inside the interval callback?  A:
// the React Compiler lint rule rejects set-state-in-effect-body.
// 'use client': timers and state.
"use client";

// useState holds the tick; useEffect owns the interval and its cleanup.
import { useEffect, useState } from "react";
// lucide-react icons used inside the mockups.
import {
  Activity,
  Check,
  CornerDownLeft,
  DatabaseBackup,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Waypoints,
  Wrench,
} from "lucide-react";

/** The three animated mockups that sit in the tops of the step cards.
 *
 * The reference ships these as Lottie — `data-animation-type="lottie"`, `autoplay`, `loop`,
 * 5.62s / 4.92s / 3.37s, and explicitly *not* an IX2 target, so they run on their own clock
 * rather than on scroll. That is the behaviour reproduced here; what is not reproduced is the
 * delivery. A Lottie of our console would be a JSON blob that cannot be re-coloured when a
 * token moves, cannot be corrected when the product changes, and would have to be re-exported
 * from a design tool every time either happens. These are the real components' vocabulary —
 * the same chips, the same severity colours, the same pipeline stage names as /auto-remediate
 * — so they stay true for free.
 *
 * Every scene is a pure function of one integer tick. Nothing holds its own animation state,
 * which is what stops the parts of a scene drifting out of step with each other over a long
 * page session, and makes the whole loop restartable by resetting a single number.
 */

/** 60ms — about 17 updates a second. Fast enough that typing does not look mechanical, slow
 * enough that three of these looping at once is not a frame budget anyone notices. */
// TICK_MS = 60 ms per tick (about 17 updates a second).
const TICK_MS = 60;

// useTick(total, active): returns the current tick 0..total-1; it only runs while `active` is true.
function useTick(total: number, active: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    // Inactive (off screen) -> no interval.
    if (!active) return;
    // setState lives in the interval callback, never in the effect body — the compiler's
    // set-state-in-effect rule rejects the latter, and tick 0 is already the initial state.
    // Every 60 ms advance the tick and wrap around at `total` (modulo) -> an endless loop.
    const id = setInterval(() => setT((v) => (v + 1) % total), TICK_MS);
    // Cleanup stops the interval (on unmount or when `active` flips).
    return () => clearInterval(id);
  }, [total, active]);
  return t;
}

// clamp(n, lo, hi): keep n within [lo, hi].
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The mockup's own box — inset 1rem from three sides, like the reference's
 * `.card_illustration`.
 *
 * Symmetric, and not cropped. The reference does overhang its right edge, but it can afford
 * to: its art is a fixed-size bitmap whose right-hand column is filler, so the cut lands on
 * nothing. Ours is a live layout, and any overhang at all reads as a panel that is *supposed*
 * to line up with the left border and failed to — an alignment bug rather than a window onto
 * something larger. Only the bottom still runs long, which is where the fade already explains
 * the cut. */
// Frame: the mockup's own box, inset from the card edges.
function Frame({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-x-6 top-5">{children}</div>;
}

/** The mockup's own surface.
 *
 * This was a dark plate — `rgba(8,11,16,0.62)` — and that was the thing cancelling out the
 * pane plate behind it. Scanning the reference across its panel border settles what it should
 * be, at 2x, luminance:
 *
 *   left edge,  y=45%   outside 20 21 21 21 │ inside 25 25 26 26 27 27 28
 *   right edge, y=45%   inside 27 26 25 25 │ border 31 │ outside 22 21 20 19
 *
 * Crossing *into* the panel the backdrop gets brighter, not darker. But at the window's
 * centre, where the plate peaks at rgb(62,78,104), the same panel reads rgb(45,56,74) — so it
 * is not a plain white wash either. It lifts the dim and pulls down the lit, which is what a
 * translucent mid-tone does. Solving both readings at once:
 *
 *   25 = α·g + (1-α)·21     →   α = 0.434
 *   55 = α·g + (1-α)·74     →   g ≈ rgb(23,27,35)
 *
 * which is --surface within a couple of steps, so that is what it is written as. The effect
 * is a sheet of glass laid over the plate rather than a hole cut in it.
 *
 * No blur, and no shadow. The reference's mockup is baked Lottie art, so nothing softens the
 * seams running under it — they stay sharp edge to edge — and the scan shows no dark halo
 * outside the border either: 25 inside, 22 just out, 19 further out is the vignette falling
 * away, not a cast shadow. */
// Panel: the glass-like surface behind the mockup content (translucent surface colour + 1px
// border).
function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-[12px] border border-white/10 bg-surface/45 ${className}`}>{children}</div>
  );
}

/* ─────────────────────────── 1. Describe what's wrong ─────────────────────────── */

// Scene 1 text that gets 'typed'.
const PROMPT = "Disk on prod-db-01 at 94%";
/* 100 ticks = 6.0s. Beats: idle → type → armed → dispatched → hold. */
// Scene 1 timing (in ticks): 100 ticks = 6 s; typing starts at tick 8, one character every 2 ticks;
// the button arms at 66 and the request is 'sent' at 78.
const S1 = { total: 100, typeFrom: 8, ticksPerChar: 2, armed: 66, sent: 78 };

// RequestScene: types a symptom, then 'dispatches' it.
export function RequestScene({ active }: { active: boolean }) {
  // Current tick.
  const t = useTick(S1.total, active);
  // Visible text = the first N characters, N = (tick - typeFrom) / ticksPerChar clamped to
  // 0..length.
  const shown = PROMPT.slice(0, clamp(Math.floor((t - S1.typeFrom) / S1.ticksPerChar), 0, PROMPT.length));
  // armed: the dispatch button lights up.
  const armed = t >= S1.armed;
  // sent: the request has gone out.
  const sent = t >= S1.sent;
  // The caret keeps blinking after the text lands, then goes out once the request is away.
  // Caret blinks (visible 6 of every 10 ticks) until the request is sent.
  const caret = !sent && t % 10 < 6;

  // Return the mockup.
  return (
    <Frame>
      {/* Panel with padding. */}
      <Panel className="p-3.5">
        {/* Top row: terminal icon + typed text. */}
        <div className="flex items-start gap-2.5">
          {/* Icon tile. */}
          <span className="grid size-7 shrink-0 place-items-center rounded-[8px] border border-white/10 bg-white/[0.04]">
            <Terminal size={13} className="text-brand" />
          </span>
          {/* Typed text area (fixed min-height so the layout doesn't jump while typing); */}
          {/* placeholder shown while empty. */}
          <p className="min-h-[86px] flex-1 text-[13px] leading-[1.6] text-foreground">
            {shown || <span className="text-faint">Describe the symptom…</span>}
            {/* The caret: a thin bar toggled with opacity. */}
            <span
              aria-hidden
              className="ml-px inline-block h-[13px] w-[1.5px] translate-y-[2px] bg-brand-2"
              style={{ opacity: caret ? 1 : 0 }}
            />
          </p>
        </div>

        {/* Footer row: 'Plain language' hint and a 'dispatch' key hint. */}
        <div className="mt-3 flex items-center gap-1.5 border-t border-white/8 pt-2.5 font-mono text-[10px] text-faint">
          <Sparkles size={11} className="shrink-0" />
          Plain language
          <span className="ml-auto flex shrink-0 items-center gap-1">
            <CornerDownLeft size={11} /> dispatch
          </span>
        </div>

        {/* The dispatch button: gradient + glow once armed, grey before. */}
        <div
          className="mt-2.5 flex items-center justify-center gap-1.5 rounded-[8px] py-2 text-[12px] font-medium transition-[background,color,box-shadow] duration-300"
          style={
            armed
              ? {
                  backgroundImage: "var(--grad)",
                  color: "#0c0f14",
                  boxShadow: "0 0 26px -8px rgba(52,245,197,0.75)",
                }
              : { background: "rgba(255,255,255,0.05)", color: "var(--faint)" }
          }
        >
          {/* Icon and label change once the request is sent. */}
          {sent ? <Check size={13} /> : <Waypoints size={13} />}
          {sent ? "Dispatched to the fleet" : "Dispatch to fleet"}
        </div>
      </Panel>
    </Frame>
  );
}

/* ─────────────────────────── 2. The orchestrator routes it ─────────────────────────── */

// ROUTES: the three example agents the router can pick (name, icon, colour).
const ROUTES = [
  { name: "System Health", icon: Activity, color: "#34f5c5" },
  { name: "Log Analyzer", icon: ScrollText, color: "#5ac8ff" },
  { name: "Backup & DR", icon: DatabaseBackup, color: "#2f7fe0" },
] as const;

// Row geometry shared by the chips and the connector lines so they always line up.
/* Row geometry, shared by the chip stack and the connector SVG so the two cannot disagree. */
const ROW_H = 44;
const ROW_GAP = 8;
const STACK_H = ROW_H * 3 + ROW_GAP * 2;
const ROW_CY = (i: number) => ROW_H / 2 + i * (ROW_H + ROW_GAP);
const LINK_W = 44;
// MATCH = index of the agent this symptom routes to (System Health).
const MATCH = 0; // the agent this symptom routes to

/* 84 ticks = 5.0s. */
// Scene 2 timing: 84 ticks = 5 s; the dot travels between tick 12 and 40.
const S2 = { total: 84, travelFrom: 12, travelTo: 40 };

// bezier(): evaluate a cubic Bezier at parameter u (the standard four-term formula). The dot uses
// the same control points as the drawn path, so it sits exactly on the line.
/** Cubic Bézier evaluated at u, for the dot that runs down the matched connector. The path
 * and this share one control-point set, so the dot is on the line by construction rather
 * than by two definitions that have to be kept in sync. */
function bezier(p0: number, p1: number, p2: number, p3: number, u: number) {
  const v = 1 - u;
  return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
}

// linkPath(i): SVG path from the router (row 1's height) to row i with a smooth S-curve.
const linkPath = (i: number) =>
  `M0,${ROW_CY(1)} C${LINK_W * 0.5},${ROW_CY(1)} ${LINK_W * 0.5},${ROW_CY(i)} ${LINK_W},${ROW_CY(i)}`;

// RoutingScene: router hub, connector lines and three agent chips; the dot runs to the matched
// agent.
export function RoutingScene({ active }: { active: boolean }) {
  const t = useTick(S2.total, active);
  // travel 0..1 over the travel window.
  const travel = clamp((t - S2.travelFrom) / (S2.travelTo - S2.travelFrom), 0, 1);
  // routing = the dot is moving now; matched = it has arrived.
  const routing = t >= S2.travelFrom && t < S2.travelTo;
  const matched = t >= S2.travelTo;

  // Dot position along the curve (x and y use the control points of the path).
  const dotX = bezier(0, LINK_W * 0.5, LINK_W * 0.5, LINK_W, travel);
  const dotY = bezier(ROW_CY(1), ROW_CY(1), ROW_CY(MATCH), ROW_CY(MATCH), travel);

  return (
    <Frame>
      {/* Panel laid out as a row: hub | connectors | chips. */}
      <Panel className="flex items-center gap-0 p-3.5">
        {/* The hub. Pulses only while it is actually deciding. */}
        {/* Hub (the router). */}
        <div className="flex shrink-0 flex-col items-center gap-1.5">
          {/* Hub icon box: glows while routing. */}
          <span
            className="grid size-11 place-items-center rounded-[12px] border transition-[box-shadow,border-color] duration-500"
            style={{
              borderColor: routing || matched ? "rgba(62,156,255,0.55)" : "rgba(255,255,255,0.12)",
              background: "rgba(62,156,255,0.10)",
              boxShadow: routing ? "0 0 24px -4px rgba(62,156,255,0.8)" : "none",
            }}
          >
            <Waypoints size={17} className="text-brand" />
          </span>
          {/* Hub caption. */}
          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-faint">Router</span>
        </div>

        {/* Connector SVG sized to the stack of rows. */}
        <svg
          width={LINK_W}
          height={STACK_H}
          viewBox={`0 0 ${LINK_W} ${STACK_H}`}
          className="shrink-0"
          fill="none"
          aria-hidden
        >
          {/* One curved line per agent; the matched one turns mint once the dot arrives. */}
          {ROUTES.map((_, i) => (
            <path
              key={i}
              d={linkPath(i)}
              stroke={matched && i === MATCH ? "#34f5c5" : "rgba(255,255,255,0.13)"}
              strokeWidth="1.25"
              className="transition-[stroke] duration-500"
            />
          ))}
          {/* The moving dot, drawn only while routing. */}
          {routing && <circle cx={dotX} cy={dotY} r="3" fill="#34f5c5" style={{ filter: "drop-shadow(0 0 5px #34f5c5)" }} />}
        </svg>

        {/* Column of agent chips. */}
        <div className="flex min-w-0 flex-1 flex-col" style={{ gap: ROW_GAP }}>
          {/* One chip per agent. */}
          {ROUTES.map((r, i) => {
            // lit = this is the matched agent and routing has finished.
            const lit = matched && i === MATCH;
            return (
              <div
                key={r.name}
                className="flex items-center gap-2 rounded-[8px] border px-2.5 transition-[border-color,background] duration-500"
                style={{
                  height: ROW_H,
                  borderColor: lit ? "rgba(52,245,197,0.5)" : "rgba(255,255,255,0.09)",
                  background: lit ? "rgba(52,245,197,0.09)" : "rgba(255,255,255,0.02)",
                  opacity: matched && !lit ? 0.45 : 1,
                }}
              >
                {/* Agent icon in its own colour. */}
                <r.icon size={13} className="shrink-0" style={{ color: r.color }} />
                {/* Agent name. */}
                <span className="truncate text-[12px] text-muted-foreground">{r.name}</span>
                {/* 'matched' badge on the lit chip. */}
                {lit && (
                  <span className="ml-auto shrink-0 rounded-[90px] bg-ok-soft px-1.5 py-[2px] font-mono text-[9.5px] text-ok">
                    matched
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </Panel>
    </Frame>
  );
}

/* ─────────────────────────── 3. It fixes, then proves it ─────────────────────────── */

/* The real pipeline off /auto-remediate, so the mockup is not telling a different story from
   the page it is advertising. */
// STAGES: the real remediation pipeline (Detect -> Diagnose -> Remediate -> Verify) and which agent
// owns each stage - mirrors /auto-remediate.
const STAGES = [
  { name: "Detect", who: "System Health", icon: Activity },
  { name: "Diagnose", who: "Log Analyzer", icon: Search },
  { name: "Remediate", who: "Backup & DR", icon: Wrench },
  { name: "Verify", who: "Supervisor", icon: ShieldCheck },
] as const;

/* 88 ticks = 5.3s. A stage lands every 12 ticks, then the log row drops in. */
// Scene 3 timing: 88 ticks = 5.3 s; the first stage completes at tick 10, then one every 12 ticks;
// the audit row appears at tick 62.
const S3 = { total: 88, first: 10, every: 12, logged: 62 };

// RemediateScene: the four stages tick off one by one, then the audit-log row slides in.
export function RemediateScene({ active }: { active: boolean }) {
  const t = useTick(S3.total, active);
  // logged: show the audit row.
  const logged = t >= S3.logged;

  return (
    <Frame>
      {/* No panel header. Four stages plus the audit row already overrun the window, and the
          card's own title says what this is — a caption inside a caption only pushed the one
          line that matters, the logged outcome, down under the bottom fade. */}
      {/* Panel with the stage list. */}
      <Panel className="p-3">
        <div className="flex flex-col gap-1.5">
          {/* One row per stage. */}
          {STAGES.map((s, i) => {
            // `at` = tick when this stage completes.
            const at = S3.first + i * S3.every;
            // done = completed; running = in the 12-tick window before it completes.
            const done = t >= at;
            const running = t >= at - S3.every && t < at;
            return (
              <div
                key={s.name}
                className="flex items-center gap-2 rounded-[8px] border px-2.5 py-1.5 transition-[border-color,background,opacity] duration-500"
                style={{
                  borderColor: done ? "rgba(52,245,197,0.34)" : "rgba(255,255,255,0.08)",
                  background: done ? "rgba(52,245,197,0.06)" : "rgba(255,255,255,0.02)",
                  opacity: done || running ? 1 : 0.4,
                }}
              >
                {/* Icon turns green when done. */}
                <s.icon size={13} className={"shrink-0 " + (done ? "text-ok" : "text-faint")} />
                <span className="text-[12px] text-foreground">{s.name}</span>
                <span className="truncate font-mono text-[10px] text-faint">{s.who}</span>
                {/* Right side: a check mark when done, otherwise a dot (blue + glow while */}
                {/* running). */}
                <span className="ml-auto shrink-0">
                  {done ? (
                    <Check size={13} className="text-ok" />
                  ) : (
                    <span
                      className="block size-1.5 rounded-[90px]"
                      style={{
                        background: running ? "#3e9cff" : "rgba(255,255,255,0.18)",
                        boxShadow: running ? "0 0 8px #3e9cff" : "none",
                      }}
                    />
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {/* The audit row. Slides up from under the stack the moment Verify passes — the whole
            claim of the page is that a run ends on the record, so the record is the payoff. */}
        {/* Audit row: fades and slides up 8px when `logged` becomes true (the 'it ends on */}
        {/* the record' payoff). */}
        <div
          className="mt-2 flex items-center gap-2 rounded-[8px] border border-white/10 bg-white/[0.03] px-2.5 py-2 transition-[opacity,transform] duration-500"
          style={{ opacity: logged ? 1 : 0, transform: `translateY(${logged ? 0 : 8}px)` }}
        >
          <span className="font-mono text-[10px] text-faint">14:22:07</span>
          <span className="truncate text-[12px] text-muted-foreground">Disk reclaimed — 41% free</span>
          <span className="ml-auto shrink-0 rounded-[90px] bg-ok-soft px-1.5 py-[2px] font-mono text-[9.5px] text-ok">
            healthy
          </span>
        </div>
      </Panel>
    </Frame>
  );
}
