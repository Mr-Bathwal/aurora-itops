// =====================================================================================
// FILE: hooks/use-session.ts  -  THE CLIENT-SIDE SESSION HOOK (useSession + useRequireSession)
// =====================================================================================
// KEYWORDS: custom hook, THREE-STATE status (loading / authenticated / anonymous), useEffect with
// an `active` flag
//           (cancel flag: no setState after unmount), HttpOnly cookie, client-side guard instead of
// proxy.ts,
//           reloadKey pattern to re-run an effect, useCallback, router.replace.
// WHY CLIENT-SIDE: the session cookie is HttpOnly and set by FastAPI on ITS origin (port 8000), so
// the Next server
// never receives it. A server-side guard could not see it. The backend remains the source of truth
// and still
// authorises every request.
// 'use client': this file uses hooks, so it must run in the browser (a Client Component boundary).
// WHY a hook that asks the server (cross-Q): the cookie is HttpOnly, so client JavaScript can not
// read it; the backend's /api/auth/me is the only source of truth.
"use client";

// React hooks used here.
import { useCallback, useEffect, useState } from "react";
// useRouter from next/navigation: navigate programmatically in the App Router.
import { useRouter } from "next/navigation";
// The control API client (hosts, auth) and its Session type.
import { ControlApiError, control, type Session } from "@/lib/control-api";

/** Client-side session state.
 *
 * Client-side rather than in `proxy.ts`, and not because it is easier. The session cookie is
 * HttpOnly and set by FastAPI on its own origin, so the Next server never receives it — a
 * proxy guard would be checking for a cookie that structurally cannot be there, and would
 * either wave everyone through or lock everyone out. Next's own guidance says the same thing
 * from the other direction: proxy is for optimistic checks, not for session management.
 *
 * So the source of truth is the backend, asked once on mount. `status` is deliberately three
 * states rather than a boolean: "loading" and "signed out" look identical to a boolean and
 * must not, or every guarded page flashes its empty state before the check comes back.
 *
 * The fetch is defined inside the effect and guarded by `active`, matching `useBackendStatus`.
 * Hoisting it into a `useCallback` and calling that from the effect reads more cleanly but
 * trips the React Compiler's set-state-in-effect rule, and the guard is worth having anyway:
 * without it, a component unmounted mid-request still calls setState when the response lands.
 */
// Three states, not a boolean: 'loading' and 'signed out' look identical to a boolean, and every
// guarded page would flash its empty state first.
export type SessionStatus = "loading" | "authenticated" | "anonymous";

// useSession: ask the backend who is signed in, once on mount.
export function useSession() {
  // The session object (user id, org id, email, role) or null.
  // `Session | null` union: null = nobody (yet) signed in; avoids a fake empty-object session.
  const [session, setSession] = useState<Session | null>(null);
  // Starts as 'loading' until the first answer arrives.
  const [status, setStatus] = useState<SessionStatus>("loading");
  // Message to show if the backend is unreachable.
  const [error, setError] = useState<string | null>(null);
  // reloadKey: bump this number to re-run the effect (a manual refresh).
  const [reloadKey, setReloadKey] = useState(0);

  // Effect: runs after mount and whenever reloadKey changes.
  useEffect(() => {
    // `active` flag: set to false in the cleanup, so a response that lands after unmount does
    // nothing.
    let active = true;

    // The check lives INSIDE the effect (not a useCallback) because the React Compiler's lint rule
    // dislikes setState called from an outer function.
    async function check() {
      // try/catch: a 401 or a network error both land in catch.
      try {
        // control.me() calls GET /api/auth/me with credentials included, so the HttpOnly cookie
        // travels.
        const me = await control.me();
        // Component unmounted while waiting: stop.
        if (!active) return;
        // Store the session.
        setSession(me);
        // Now we know: authenticated.
        setStatus("authenticated");
        // Clear any old error.
        setError(null);
      } catch (e) {
        // Same guard in the error path.
        if (!active) return;
        // No session.
        setSession(null);
        // Signed out (or the backend is down).
        setStatus("anonymous");
        // A 401 is the EXPECTED answer for a signed-out visitor, so it is not shown as an error.
        // A 401 is the expected answer for a signed-out visitor and is not worth surfacing.
        // A connection failure is worth surfacing loudly — it means the backend is down, and
        // "please sign in" would be a misleading thing to show someone in that case.
        // Only a real connection problem (not an auth error) becomes a visible message: 'please
        // sign in' would mislead when the backend is down.
        setError(e instanceof ControlApiError && !e.isAuthError ? e.message : null);
      }
    }

    // Run the check.
    check();
    // Cleanup function: runs on unmount or before the effect re-runs.
    return () => {
      // Flip the flag so late responses are ignored.
      active = false;
    };
  // Dependency array [reloadKey]: re-run when it changes.
  }, [reloadKey]);

  // refresh(): a stable function (useCallback with no deps) that bumps reloadKey to force a re-
  // check.
  // WHY useCallback (cross-Q): keeps `refresh` the SAME function between renders, so a component
  // that lists it in a dependency array does not re-run its effect on every render.
  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  // signOut(): call POST /api/auth/logout, then clear local state.
  const signOut = useCallback(async () => {
    // try/catch: if the server already forgot the session, clearing locally is still correct.
    try {
      // Revoke the session on the server.
      await control.logout();
    } catch {
      /* already gone server-side; clearing locally is still correct */
    }
    // Clear the local session.
    setSession(null);
    // Move to the 'anonymous' state.
    setStatus("anonymous");
  }, []);

  // Return everything the pages need.
  return { session, status, error, refresh, signOut };
}

// useRequireSession: the GUARD. Wrap a protected page with this; it redirects anonymous visitors to
// /login.
/** Redirects to /login when the session check comes back anonymous. */
// WHY a guard HOOK and not middleware/proxy.ts (cross-Q): the session cookie belongs to the
// backend's origin, so the Next server never sees it and cannot check it before rendering.
export function useRequireSession() {
  // Reuse useSession.
  const state = useSession();
  // router for the redirect.
  const router = useRouter();
  // Redirect only when anonymous AND there is no error. If the backend is down we show the error
  // instead of bouncing to /login.
  const shouldRedirect = state.status === "anonymous" && !state.error;

  // Effect: perform the redirect as a side effect (never during render).
  useEffect(() => {
    // router.replace (not push) so the Back button does not return to the guarded page.
    if (shouldRedirect) router.replace("/login");
  }, [shouldRedirect, router]);

  // Pages read state.status to decide what to render.
  return state;
}
