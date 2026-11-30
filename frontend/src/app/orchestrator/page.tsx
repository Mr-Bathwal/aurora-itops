// FILE: src/app/orchestrator/page.tsx - a pure REDIRECT. The orchestrator became a TAB on /run, so
// the old URL forwards there (old links and bookmarks keep working).
// redirect(): a Next.js helper that throws a special error caught by the framework, producing an
// HTTP redirect on the server.
import { redirect } from "next/navigation";

// WHY keep the route at all (cross-Q, see the note): it was linked from the hero, footer and search
// palette, and bookmarks should land somewhere sensible.
/** The orchestrator lost its own nav slot: it is not a fourth agent, it is a way of reaching
 * the other three, so it now lives as a tab on /run beside them. This route stays because it
 * was linked from the hero, the footer and the search palette, and because anyone who
 * bookmarked it should still land somewhere sensible. */
// A Server Component that does nothing but redirect (no UI).
export default function OrchestratorPage() {
  // Permanent behaviour: visiting /orchestrator -> /run?tab=orchestrator.
  redirect("/run?tab=orchestrator");
}
