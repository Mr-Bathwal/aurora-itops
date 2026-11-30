// FILE: src/components/orchestrator/logic-flow-panel.tsx - a sidebar of two LOCAL video loops
// ('Watch logic flow', 'Routing activity') that play/pause on click. KEYWORDS: <video> ref, play()
// returns a Promise (autoplay policy), muted + loop + playsInline + preload='metadata' (cheap by
// default).
// 'use client': uses a video ref and click state.
"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";

// WHY cool-toned clips (cross-Q, see the note): the amber clip was the one hue the palette does not
// contain, so blue cabling was chosen to stay in family.
/** Both clips are cool-toned on purpose. `neural-network-2` is a handsome piece of footage
 * but it is amber end to end, and it sat directly beside the flow canvas — a block of the
 * one hue this palette does not contain, in the frame that gets photographed for the
 * landing page. Blue cabling reads as the same subject and stays in family. */
// Static clip list: file path + label.
const CLIPS = [
  { src: "/media/video/library/neural-network-1.mp4", label: "Watch logic flow" },
  { src: "/media/video/library/server-cables-blue.mp4", label: "Routing activity" },
];

// ClipCard: one video tile.
function ClipCard({ src, label }: { src: string; label: string }) {
  // Ref to the <video> element so we can call play()/pause().
  const videoRef = useRef<HTMLVideoElement>(null);
  // playing = current UI state (drives the play icon visibility).
  const [playing, setPlaying] = useState(false);

  // toggle: pause if playing, otherwise play.
  function toggle() {
    // Guard: ref not attached yet.
    if (!videoRef.current) return;
    if (playing) {
      videoRef.current.pause();
    } else {
      // `play()` returns a Promise that rejects if the browser blocks it; the empty catch swallows
      // that so it does not throw an unhandled rejection.
      videoRef.current.play().catch(() => {});
    }
    // Flip the state.
    setPlaying((p) => !p);
  }

  // RENDER: a button (keyboard accessible) containing the video, a dark gradient, a centred play
  // badge and a label.
  return (
    <button
      type="button"
      onClick={toggle}
      className="group relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-white/10 bg-black/40 text-left"
    >
      {/* The video: muted (required for autoplay-style behaviour), looping, inline on iOS, */}
      {/* and `preload='metadata'` so only metadata is fetched until the user plays it. */}
      <video ref={videoRef} src={src} muted loop playsInline preload="metadata" className="size-full object-cover" />
      {/* Bottom-to-top dark gradient so the caption stays readable. */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 to-transparent" />
      {/* Centre play badge (hidden while playing). */}
      <div className="pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-200" style={{ opacity: playing ? 0 : 1 }}>
        <div className="grid size-9 place-items-center rounded-full bg-black/50 backdrop-blur-sm transition-transform group-hover:scale-110">
          <Play size={15} className="ml-0.5 text-white" fill="currentColor" />
        </div>
      </div>
      {/* Caption. */}
      <div className="absolute inset-x-0 bottom-0 p-2.5 font-mono text-[10px] uppercase tracking-widest text-white/80">{label}</div>
    </button>
  );
}

/** Sidebar of local video loops — the "Watch Logic Flow" panels from the reference
 * mockup, playing/pausing on click rather than autoplaying every clip at once. */
// LogicFlowPanel: renders the clips in a column.
export function LogicFlowPanel() {
  return (
    // RENDER: vertical stack of ClipCards.
    <div className="flex flex-col gap-3">
      {/* One card per clip; key = src (unique). */}
      {CLIPS.map((c) => (
        <ClipCard key={c.src} {...c} />
      ))}
    </div>
  );
}
