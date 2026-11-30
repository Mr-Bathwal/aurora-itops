// FILE: src/lib/icon-type.ts - one shared TYPE for icon components so props can say `icon:
// IconType` instead of repeating the Lucide generic type.
// Type-only import (erased at build time).
import type { LucideIcon } from "lucide-react";

/** Shared type for Lucide icon components passed as props across the app. */
// Alias: an IconType is a React component that accepts size / className / stroke props and renders
// an SVG.
export type IconType = LucideIcon;
