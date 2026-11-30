// FILE: src/components/dashboard/gauge.tsx - A CIRCULAR PERCENT GAUGE (SVG ring). KEYWORDS: stroke-
// dasharray / stroke-dashoffset arc maths, circumference = 2 x PI x r, useCountUp animation,
// severity colour thresholds, rotate(-90) so the arc starts at 12 o'clock.
// 'use client': uses the animation hook.
"use client";

// Animates the number from 0 to the target.
import { useCountUp } from "@/hooks/use-count-up";

// Ring radius in SVG units.
const RADIUS = 32;
// Full length of the circle outline: the dash pattern 'visible = whole circumference' draws a
// complete ring.
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// severityColor: same thresholds as everywhere else: >= 90 critical, >= 70 warning, otherwise ok.
function severityColor(value: number) {
  if (value >= 90) return "var(--crit)";
  if (value >= 70) return "var(--warn)";
  return "var(--ok)";
}

// Gauge: value in percent + a label.
export function Gauge({ value, label }: { value: number; label: string }) {
  // Animated value (0 -> value).
  const animated = useCountUp(value, 900);
  // dashoffset = circumference x (1 - progress): offset 0 = full ring, offset = full circumference
  // = empty ring.
  const offset = CIRCUMFERENCE * (1 - animated / 100);
  // Colour uses the TARGET value (not the animated one) so the colour does not flicker while
  // counting.
  const color = severityColor(value);

  // RENDER: SVG 76x76 with a faint track ring, the coloured arc and the centred percentage text;
  // the label sits below.
  return (
    <div className="text-center">
      <svg width="76" height="76" viewBox="0 0 76 76">
        {/* Track: the full faint circle. */}
        <circle cx="38" cy="38" r={RADIUS} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="6" />
        {/* Value arc: same circle, round caps, dash pattern + offset; rotated -90 degrees so */}
        {/* it starts at the top; colour change transitions over 0.4 s. */}
        <circle
          cx="38"
          cy="38"
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          transform="rotate(-90 38 38)"
          style={{ transition: "stroke 0.4s" }}
        />
        {/* Centre text: rounded animated percentage (monospace). */}
        <text x="38" y="42" textAnchor="middle" fill="#EDEFF7" className="font-mono text-[14px] font-medium">
          {Math.round(animated)}%
        </text>
      </svg>
      {/* Caption under the ring. */}
      <div className="mt-1 text-[11px] uppercase tracking-[0.05em] text-faint">{label}</div>
    </div>
  );
}
