// =====================================================================================
// FILE: ui/video-tile.tsx  -  VIDEO PREVIEW TILE: a muted looping <video> that plays on hover, with
// a play-icon overlay and a caption strip (used on Activity > Media Audit Trail and the auto-
// remediate fix gallery)
// =====================================================================================
// KEYWORDS: ref to the <video> element (play()/pause() imperatively), hovered state (hides the play
// badge), muted + playsInline + preload='metadata' (cheap and autoplay-safe), gradient scrim for
// caption legibility, aspect-video.
// CROSS-Q: WHY preload='metadata'?  A: only fetch enough to show a frame, so many tiles on one page
// stay cheap. WHY `.play().catch(() => {})`?  A: play() returns a promise that rejects if the
// browser blocks it; ignore that quietly.
// 'use client': hover handlers and a video ref.
"use client";

import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";

/** Local video preview tile — muted, plays on hover, shows a caption strip.
 * Shared by the Activity page's Media Audit Trail and the auto-remediate Fix Gallery. */
// Props: video src, title and subtitle for the caption, optional className.
export function VideoTile({
  src,
  title,
  subtitle,
  className,
}: {
  src: string;
  title: string;
  subtitle: string;
  className?: string;
}) {
  // Ref to the <video> so we can call play()/pause().
  const videoRef = useRef<HTMLVideoElement>(null);
  // hovered controls the play badge's visibility.
  const [hovered, setHovered] = useState(false);

  return (
    // Tile wrapper (16:9, rounded, bordered).
    <div
      className={cn("group relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black/40", className)}
      // Hover in: show hover state and start playing (errors from blocked autoplay are ignored).
      onMouseEnter={() => {
        setHovered(true);
        videoRef.current?.play().catch(() => {});
      }}
      // Hover out: pause.
      onMouseLeave={() => {
        setHovered(false);
        videoRef.current?.pause();
      }}
    >
      {/* The video: silent, looping, inline, loads only metadata until played. */}
      <video
        ref={videoRef}
        src={src}
        muted
        loop
        playsInline
        preload="metadata"
        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      {/* Dark gradient from the bottom so the caption text stays readable. */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
      {/* Centred overlay holding the play badge; it fades out while hovered. */}
      <div
        className="pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-200"
        style={{ opacity: hovered ? 0 : 1 }}
      >
        {/* Round play badge. */}
        <div className="grid size-8 place-items-center rounded-full bg-black/50 backdrop-blur-sm">
          {/* Play icon. */}
          <Play size={14} className="ml-0.5 text-white" fill="currentColor" />
        </div>
      </div>
      {/* Caption strip at the bottom: title and a small monospace subtitle. */}
      <div className="absolute inset-x-0 bottom-0 p-2.5">
        <div className="text-[11.5px] font-semibold leading-tight text-white">{title}</div>
        <div className="mt-0.5 font-mono text-[9.5px] leading-tight text-white/60">{subtitle}</div>
      </div>
    </div>
  );
}
