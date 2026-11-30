// FILE: src/hooks/use-mouse-position.ts - per-element cursor tracking (x, y relative to the
// element) for glass 'spotlight' cards. KEYWORDS: ref, useCallback, onMouseMove handler returned
// from a hook, generic element type.
// 'use client'.
"use client";

import { useCallback, useRef, useState, type MouseEvent } from "react";

// WHY two spotlight hooks (cross-Q): useSpotlight = one global listener keyed on a CSS class; this
// one is scoped to ONE element via a ref (more idiomatic for a component that owns its own
// handler).
/** Per-element cursor tracking for glassmorphic spotlight cards. Unlike `useSpotlight`
 * (one document-level listener keyed off a shared `.spot` class), this is scoped to a
 * single element via ref — the idiomatic shape for a `<GlassCard onMouseMove>` consumer. */
export function useMousePosition<T extends HTMLElement>() {
  // ref: attach to the element so we can measure its bounding box.
  const ref = useRef<T>(null);
  // pos: cursor coordinates relative to that element (starts at 0,0).
  const [pos, setPos] = useState({ x: 0, y: 0 });

  // useCallback keeps the handler's identity stable so it does not defeat memoisation of children.
  const onMouseMove = useCallback((e: MouseEvent<T>) => {
    // Where the element is on screen.
    const rect = ref.current?.getBoundingClientRect();
    // Ref not attached yet -> ignore.
    if (!rect) return;
    // Convert viewport coordinates to element-relative ones.
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }, []);

  // Return the ref, the position and the handler to spread onto the element.
  return { ref, x: pos.x, y: pos.y, onMouseMove };
}
