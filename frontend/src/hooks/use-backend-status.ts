// =====================================================================================
// FILE: hooks/use-backend-status.ts  -  POLL THE BACKEND EVERY 15 SECONDS (online / offline /
// unknown)
// =====================================================================================
// KEYWORDS: polling with setInterval inside useEffect, cleanup function (clearInterval), `active`
// flag to avoid
//           setState after unmount, tri-state boolean (null = not checked yet), default parameter
// value.
// NOTE: it calls api.vitals(), a legacy endpoint that uses a Windows disk path, so on Linux/macOS
// it fails and the
//       indicator shows offline even though the server is running.
// 'use client': uses hooks.
// WHY polling a cheap endpoint to learn 'online' (cross-Q): there is no push channel, and
// /api/vitals is a few-millisecond read, so a 15 s ping is the simplest reliable heartbeat for the
// status dot in the navbar.
"use client";

// React hooks.
import { useEffect, useState } from "react";
// The legacy API client.
import { api } from "@/lib/api";

// intervalMs defaults to 15000 (15 s) but callers can change it.
export function useBackendStatus(intervalMs = 15000) {
  // Tri-state: null = not checked yet, true = online, false = offline.
  // WHY tri-state `boolean | null` (cross-Q): 'unknown yet' must look different from 'offline',
  // otherwise the indicator flashes red on every page load.
  const [online, setOnline] = useState<boolean | null>(null);

  // Effect: starts polling after mount.
  useEffect(() => {
    // `active` flag so a response after unmount is ignored.
    let active = true;
    // check(): ping the backend once.
    async function check() {
      // try/catch: success means online, an exception means offline.
      try {
        // Any successful call proves the server is up (vitals is cheap).
        await api.vitals();
        // Only update state if still mounted.
        if (active) setOnline(true);
      } catch {
        // Network error or non-OK response.
        if (active) setOnline(false);
      }
    }
    // Check immediately on mount, so the indicator does not wait 15 s.
    check();
    // setInterval repeats the check; keep the id to cancel it.
    const id = setInterval(check, intervalMs);
    // Cleanup function: runs on unmount.
    return () => {
      // Ignore any in-flight response.
      active = false;
      // Stop the timer, so polling never leaks after the component is gone.
      clearInterval(id);
    };
  // Re-create the timer only if intervalMs changes.
  }, [intervalMs]);

  // Return null, true or false.
  return online;
}
