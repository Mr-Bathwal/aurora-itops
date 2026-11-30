// =====================================================================================
// FILE: next.config.ts  -  NEXT.JS CONFIGURATION (typed)
// =====================================================================================
// KEYWORDS: NextConfig type, next/image optimisation, image formats (WebP vs AVIF), the Accept
// header.
// STORY: AVIF encoding hung on the dev machine, so images never painted and it looked like a broken
// path. WebP is fast.
// Import the type only (no runtime cost).
import type { NextConfig } from "next";

// The config object, typed so the editor checks every option.
const nextConfig: NextConfig = {
  // next/image options.
  images: {
    /* WebP only, deliberately — not the AVIF-then-WebP pair.
     *
     * Next picks the output format from the browser's Accept header, and browsers advertise
     * AVIF first. Encoding these photographic JPEGs to AVIF on this machine does not finish:
     * a single 256px-wide thumbnail did not return after five minutes, so the request simply
     * hangs and the <img> never paints. It looked like a broken image path; it was the
     * encoder. Requesting the same URL without an Accept header returned JPEG instantly,
     * which is what made it hard to see.
     *
     * WebP encodes in milliseconds here and is supported everywhere we care about. If AVIF
     * is wanted later, generate it ahead of time in the build rather than on request. */
    // formats: which formats Next may generate. WebP only, because requesting AVIF made the encoder
    // hang here.
    formats: ["image/webp"],
  },
};

// Next reads the default export.
export default nextConfig;
