// =====================================================================================
// FILE: next.config.ts  -  NEXT.JS CONFIGURATION (typed)
// =====================================================================================
// STORY: AVIF encoding hung on the dev machine, so images never painted and it looked like a broken
// path. WebP is fast.
// Import the type only (no runtime cost).
import type { NextConfig } from "next";

// BACKEND_URL (optional): the public address of the FastAPI backend, e.g. https://aurora-ops.onrender.com.
// Set it on the host (Vercel) and the browser talks to THIS site only: Next forwards every /api/* request
// to the backend (see rewrites below). That keeps the login cookie same-site, so it works in every
// browser and no CORS setup is needed. Leave it unset for local development (the app then calls
// http://localhost:8000 directly, exactly as before).
const BACKEND_URL = (process.env.BACKEND_URL ?? "").replace(/\/+$/, "");

// The config object, typed so the editor checks every option.
const nextConfig: NextConfig = {
  // With BACKEND_URL set, the two API clients (src/lib/api.ts and src/lib/control-api.ts) must use
  // relative URLs. They read NEXT_PUBLIC_API_URL, and "" means "same origin". Without BACKEND_URL the
  // value is left alone, so local development and any explicit NEXT_PUBLIC_API_URL keep working.
  env: BACKEND_URL ? { NEXT_PUBLIC_API_URL: "" } : {},
  // Forward /api/* to the backend when BACKEND_URL is set (a server-side proxy, invisible to the browser).
  async rewrites() {
    return BACKEND_URL ? [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }] : [];
  },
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
