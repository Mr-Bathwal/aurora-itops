// FILE: src/hooks/use-vitals.ts - POLLS /api/vitals (CPU, memory, disk %) every few seconds.
// KEYWORDS: polling with setInterval, `active` flag against late responses, derived `loading`,
// effect cleanup.
// 'use client': hooks run in the browser.
"use client";

import { useEffect, useState } from "react";
import { api, type Vitals } from "@/lib/api";

// intervalMs defaults to 6000 (6 s).
export function useVitals(intervalMs = 6000) {
  // vitals: the last good reading, or null until the first response.
  const [vitals, setVitals] = useState<Vitals | null>(null);
  // error: boolean (not a message) - the UI only needs to know 'it failed'.
  const [error, setError] = useState(false);

  useEffect(() => {
    // `active` is flipped in the cleanup so a response that arrives AFTER the component unmounted
    // is ignored (no state update on a dead component).
    let active = true;
    async function load() {
      try {
        // One request to the backend; the typed api client returns {cpu, memory, disk}.
        const data = await api.vitals();
        // Only update state if still mounted.
        if (active) {
          setVitals(data);
          setError(false);
        }
      // Network/HTTP failure -> mark error (keep showing the last good vitals).
      } catch {
        if (active) setError(true);
      }
    }
    // Fetch immediately...
    load();
    // ...then repeat every intervalMs.
    const id = setInterval(load, intervalMs);
    // Cleanup: stop updates and clear the timer - WHY (cross-Q): otherwise the interval keeps
    // running after navigation (a leak).
    return () => {
      active = false;
      clearInterval(id);
    };
  // Re-create the timer only if the interval changes.
  }, [intervalMs]);

  // Derived loading flag: still loading when we have neither data nor an error (no extra state).
  return { vitals, error, loading: vitals === null && !error };
}
