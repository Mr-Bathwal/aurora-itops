// FILE: src/app/run/page.tsx - the /run route as a SERVER COMPONENT that reads the URL's query
// string and passes it to the Client Component.
// KEYWORDS: Server Component (no 'use client'), async page, `searchParams` is a PROMISE in this
// Next.js version (must be awaited), props down to RunPageClient, ?tab= / ?autorun=1 deep links
// (used by the search palette, fleet cards, auto-run).
// The interactive client half (state, hooks, animations).
import { RunPageClient } from "./run-page-client";

// WHY server-side searchParams and not useSearchParams (cross-Q, see the note): the docs'
// alternative needs a Suspense boundary that stays unresolved here, and this route needs the tab
// BEFORE first paint.
/** Reads the query string on the server and hands it down as props. The docs' alternative —
 * `useSearchParams` inside a Suspense boundary — leaves the boundary unresolved here, and
 * this route needs the tab before first paint anyway. */
// Default export async function = an async Server Component (it can `await` data directly).
export default async function RunPage({
  searchParams,
}: {
  // Next.js passes the query string as a Promise of an object (values can be string | string[] |
  // undefined).
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // Await it, then pull out the two parameters we care about.
  const { tab, autorun } = await searchParams;

  // Validate/normalise: `tab` must be a plain string (else null); autorun is true only for exactly
  // '1'.
  return <RunPageClient initialTab={typeof tab === "string" ? tab : null} autorun={autorun === "1"} />;
}
