// =====================================================================================
// FILE: app/run/page.tsx  -  THE /run ROUTE (a SERVER COMPONENT)
// =====================================================================================
// KEYWORDS: Next.js App Router, Server Component (no 'use client'), async page, searchParams as a
// PROMISE (Next 15/16),
//           passing server-read data to a Client Component as props, typeof narrowing.
// WHY: the page needs the ?tab= and ?autorun=1 values BEFORE first paint, so it reads them on the
// server and passes
// them down. The alternative (useSearchParams inside Suspense) would flash the wrong tab.
// The interactive part lives in a Client Component (run-page-client.tsx).
import { RunPageClient } from "./run-page-client";

/** Reads the query string on the server and hands it down as props. The docs' alternative —
 * `useSearchParams` inside a Suspense boundary — leaves the boundary unresolved here, and
 * this route needs the tab before first paint anyway. */
// default export async function: this file IS the route component for /run. It is a Server
// Component because it has no 'use client'.
export default async function RunPage({
  // Next.js passes searchParams in as a PROMISE in this version.
  searchParams,
}: {
  // Type: a dictionary of query-string values, each a string, an array or undefined.
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // await it, then destructure the two values we care about (?tab=... and ?autorun=...).
  const { tab, autorun } = await searchParams;

  // Hand them to the client component as plain props. `typeof tab === 'string'` narrows away arrays
  // and undefined, and autorun is true only for '?autorun=1'.
  return <RunPageClient initialTab={typeof tab === "string" ? tab : null} autorun={autorun === "1"} />;
}
