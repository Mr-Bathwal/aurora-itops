// =====================================================================================
// FILE: lib/control-api.ts  -  THE AUTHENTICATED API CLIENT (accounts, hosts, metrics, runs)
// =====================================================================================
// KEYWORDS: credentials: "include" (send the HttpOnly session cookie), CORS vs SameSite (site vs
// origin),
//           custom Error class with an isAuthError getter, generic request<T>, TypeScript types
// mirroring the
//           backend's JSON, a `control` object with one function per endpoint.
// WHY A SECOND CLIENT: api.ts sends no credentials. Mixing them would make every call carry a
// credentials flag that
// only half need. Every call here is authenticated and host-scoped.
/** Client for the control plane — accounts, hosts, metrics, thresholds.
 *
 * Separate from `api.ts` on purpose. That module talks to the original single-machine
 * endpoints and sends no credentials; everything here is authenticated and host-scoped, and
 * mixing the two would mean every call carrying a `credentials` flag that only half of them
 * need.
 *
 * `credentials: "include"` on every request, because the session lives in an HttpOnly cookie
 * the backend sets on its own origin. Worth being precise about why that works: the cookie is
 * `SameSite=Lax`, and SameSite is evaluated per *site*, not per origin — port is not part of a
 * site — so `localhost:3000` calling `localhost:8000` is same-site and the cookie rides along.
 * It is still cross-*origin*, which is why the backend names both origins explicitly in its
 * CORS config; `allow_origins: ["*"]` is not permitted once credentials are involved.
 *
 * The same fact rules out Next's `proxy.ts` for route protection: the cookie belongs to
 * :8000, so the Next server never receives it and cannot check a session before rendering.
 * Guarding happens client-side in `useSession` instead.
 */

// Base URL of the backend (same default as api.ts).
// NEXT_PUBLIC_ prefix = this env var is inlined into the BROWSER bundle at build time (so never put
// a secret in it); `??` falls back only when it is null/undefined.
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ControlApiError: carries the HTTP status so callers can tell 401 (signed out) from 502 (host
// unreachable).
// WHY a custom Error subclass (cross-Q): callers can test `err instanceof ControlApiError` and read
// `err.status` instead of parsing message text.
export class ControlApiError extends Error {
  // Parameter properties: `public status` becomes a field automatically.
  constructor(
    public status: number,
    message: string
  ) {
    // Pass the message to the base Error.
    super(message);
    // Name used when logging.
    this.name = "ControlApiError";
  }

  /** True when the caller should be sent back to the login screen. */
  // A getter (read like a property): true when the status is 401, meaning 'send the user to
  // /login'.
  get isAuthError() {
    return this.status === 401;
  }
}

// request<T>: the generic fetch wrapper for authenticated calls.
// WHY one generic wrapper (cross-Q): auth, JSON headers and error handling live in ONE place, so
// every call below is a one-liner. NOTE: `<T>` is a compile-time promise only - the JSON is cast,
// not validated at runtime (a schema library like zod would add that, at the cost of more code).
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // Declared first so the code after try/catch can use it.
  // `let` without a value: assigned inside the try block, used after it (TypeScript knows it is
  // definitely assigned because the catch always throws).
  let res: Response;
  // try/catch only around the network call.
  try {
    // Full URL = base + path.
    res = await fetch(`${API_URL}${path}`, {
      // Spread the caller's options (method, body).
      ...init,
      // credentials: 'include' makes the browser SEND the HttpOnly cookie on this cross-origin
      // request. Without it the backend would see no session.
      credentials: "include",
      // Always JSON; the caller's extra headers are merged in.
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  // fetch rejected: the server could not be reached (down, or blocked by CORS).
  } catch {
    // Status 0 = never reached the control plane.
    throw new ControlApiError(0, `Can't reach the control plane at ${API_URL}. Is it running?`);
  }
  // A response arrived but with an error status (4xx/5xx).
  if (!res.ok) {
    // FastAPI puts the human-readable reason in `detail`; fall back to the status text (502 from
    // the transport layer has no JSON body).
    // FastAPI puts the human-readable reason in `detail`. Falling back to the status text
    // matters for 502s from the transport layer, which have no JSON body at all.
    // Default message: '502 Bad Gateway' style.
    let detail = `${res.status} ${res.statusText}`;
    // Try to read the JSON body.
    try {
      const body = await res.json();
      // Use detail if present; objects (validation errors) are stringified.
      if (body?.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    // Not JSON: keep the status line.
    } catch {
      /* non-JSON error body; the status line is the best we have */
    }
    // Throw with the real status so callers can branch on it (isAuthError).
    throw new ControlApiError(res.status, detail);
  }
  // 204 No Content has no body to parse.
  // `undefined as T`: a type assertion so void-style calls (204 No Content) still satisfy the
  // generic return type.
  if (res.status === 204) return undefined as T;
  // Success: parse the JSON as T.
  return res.json();
}

// --- TYPES that mirror the backend JSON, so the compiler checks every property access ---
/* ---------- types ---------- */

// The signed-in user (from GET /api/auth/me).
// type vs interface: `type` aliases are used throughout this file for plain data shapes that mirror
// backend JSON.
export type Session = { user_id: string; org_id: string; email: string; role: string };

// Which transport a host uses (who opens the connection).
// String-literal UNION types: the compiler only accepts these exact values, which prevents typos
// like 'ssh ' or 'SSH'.
export type ConnectionType = "local" | "agent" | "ssh";
// Host lifecycle status.
export type HostStatus = "pending" | "online" | "offline" | "error";

// A host row. Nullable fields are null until the host has been tested or has enrolled; the `?` ones
// may be absent.
export type Host = {
  id: string;
  name: string;
  // connection_type decides WHO opens the connection: local = same machine, agent = the customer's
  // agent dials OUT to us, ssh = we dial IN.
  connection_type: ConnectionType;
  status: HostStatus;
  // os_family / os_version / hostname are null until the first successful probe fills them in.
  os_family: string | null;
  os_version: string | null;
  hostname: string | null;
  agent_version: string | null;
  last_seen_at: string | null;
  last_error: string | null;
  created_at: string;
  // Optional fields (`?`) exist only on some endpoints (e.g. address is only for SSH hosts).
  address?: string | null;
  enrolled_at?: string | null;
};

// Response from creating an agent host: the host plus the ONE-TIME enrolment token and the install
// command.
// Intersection type `Host & {...}`: a Host with extra fields. The enrolment token is shown ONCE;
// only its hash is stored server-side.
export type NewAgentHost = Host & {
  enrol_token: string;
  enrol_expires_at: string;
  install_command: string;
};

// Trend statistics for one metric (min, max, average, p95, change and direction). `sufficient_data`
// is false when there is too little history.
export type Trend = {
  metric: string;
  window_hours: number;
  samples: number;
  sufficient_data: boolean;
  note?: string;
  current?: number;
  min?: number;
  max?: number;
  avg?: number;
  p95?: number;
  change?: number;
  direction?: "rising" | "falling" | "stable";
};

// An anomaly finding such as a rising disk trend.
export type Anomaly = { metric: string; level: string; kind: string; detail: string };

// Per-host thresholds; `customised` says whether they differ from the defaults.
export type Thresholds = { warn: number; crit: number; customised: boolean };

// One finding computed by the backend's evaluate() (code, not the LLM).
export type Finding = {
  metric: string;
  label: string;
  value: number | boolean;
  level: "OK" | "WARNING" | "CRITICAL";
};

// The evaluation block: overall status plus findings plus checks that could not run.
export type Evaluation = {
  overall_status: "HEALTHY" | "WARNING" | "CRITICAL";
  findings: Finding[];
  checks_unavailable: string[];
};

// A snapshot: a dictionary of probes, plus the evaluation.
// Snapshot = a dictionary of probe results (cpu, memory...) INTERSECTED with an optional
// `evaluation` object computed by backend code.
export type Snapshot = Record<string, Record<string, unknown>> & { evaluation?: Evaluation };

// Background collector status (is it running, last cycle, last error).
export type CollectorStatus = {
  running: boolean;
  enabled: boolean;
  cycles: number;
  interval_seconds: number;
  last_run: string | null;
  last_error: string | null;
  hosts_ok: number;
  hosts_failed: number;
};

// A stored run (the audit trail row).
export type RunRecord = {
  id: string;
  host_id: string | null;
  host_name: string | null;
  agent_key: string;
  request: string | null;
  report: string | null;
  severity: string | null;
  started_at: string;
  error: string | null;
};

// --- CALLS: the `control` object ---
/* ---------- calls ---------- */

// `control.x()` is how components talk to the authenticated backend.
// `control` is a plain object of arrow functions (not a class): easy to import, tree-shakes and
// mocks well in tests.
export const control = {
  // POST /api/auth/signup: create a workspace and sign in (the cookie is set by the response).
  signup: (email: string, password: string, org_name: string) =>
    request<Session & { session_token: string }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password, org_name }),
    }),

  // POST /api/auth/login.
  login: (email: string, password: string) =>
    request<Session & { session_token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  // POST /api/auth/logout.
  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  // GET /api/auth/me: who am I? Used by useSession on every protected page.
  // WHY me() exists (cross-Q): the session cookie is HttpOnly, so JavaScript cannot read it - the
  // only way to know who is signed in is to ask the server.
  me: () => request<Session>("/api/auth/me"),

  // GET /api/hosts: the host inventory.
  hosts: () => request<{ hosts: Host[] }>("/api/hosts"),
  // GET one host.
  host: (id: string) => request<Host>(`/api/hosts/${id}`),

  // POST /api/hosts/agent: returns the enrolment token (shown once).
  addAgentHost: (name: string) =>
    request<NewAgentHost>("/api/hosts/agent", { method: "POST", body: JSON.stringify({ name }) }),

  // POST /api/hosts/ssh: the SSH credential is sent over HTTPS and encrypted at rest by the
  // backend.
  addSshHost: (body: {
    name: string;
    address: string;
    username: string;
    port: number;
    auth_method: "password" | "private_key";
    secret: string;
  }) => request<Host>("/api/hosts/ssh", { method: "POST", body: JSON.stringify(body) }),

  // POST reissue: a new enrolment token.
  reissueEnrolment: (id: string) =>
    request<{ enrol_token: string; enrol_expires_at: string }>(`/api/hosts/${id}/reissue`, {
      method: "POST",
    }),

  // POST test: the Test connection button.
  testHost: (id: string) =>
    request<{ ok: boolean; error?: string; os_family?: string; hostname?: string }>(
      `/api/hosts/${id}/test`,
      { method: "POST" }
    ),

  // DELETE a host.
  deleteHost: (id: string) => request<{ ok: boolean }>(`/api/hosts/${id}`, { method: "DELETE" }),

  // GET snapshot: raw metrics with an evaluation (NO LLM).
  snapshot: (id: string) => request<Snapshot>(`/api/hosts/${id}/snapshot`),

  // GET trends for a time window (default 24 hours).
  trends: (id: string, hours = 24) =>
    request<{ trends: Record<string, Trend>; anomalies: Anomaly[]; thresholds: Thresholds }>(
      `/api/hosts/${id}/trends?hours=${hours}`
    ),

  // GET one metric's raw series for charts.
  series: (id: string, metric: string, hours = 24) =>
    request<{ metric: string; points: { recorded_at: string; value: number }[] }>(
      `/api/hosts/${id}/series/${metric}?hours=${hours}`
    ),

  // GET thresholds.
  thresholds: (id: string) => request<Thresholds>(`/api/hosts/${id}/thresholds`),

  // PUT thresholds (warn and crit may be null to reset).
  setThresholds: (id: string, warn_pct: number | null, crit_pct: number | null) =>
    request<Thresholds>(`/api/hosts/${id}/thresholds`, {
      method: "PUT",
      body: JSON.stringify({ warn_pct, crit_pct }),
    }),

  // POST health check: the explicit AI health check (costs a model call, so it is a deliberate
  // button).
  // WHY health check is a POST and separate from snapshot (cross-Q): it calls the LLM (slow, costs
  // money, not idempotent), while snapshot is a cheap deterministic read.
  healthCheck: (id: string, query?: string) =>
    request<{ report: string; severity: string; run_id: string; host_name: string }>(
      // The optional question is URL-encoded.
      // encodeURIComponent: escapes spaces and special characters so a free-text question cannot
      // break the URL.
      `/api/hosts/${id}/health${query ? `?query=${encodeURIComponent(query)}` : ""}`,
      { method: "POST" }
    ),

  // GET collector status.
  collector: () => request<CollectorStatus>("/api/collector"),
  // POST collect now: force a collection cycle.
  collectNow: () => request<{ hosts_ok: number; hosts_failed: number }>("/api/collector/run", { method: "POST" }),

  // GET the run history (audit trail).
  runs: (limit = 50) => request<{ runs: RunRecord[] }>(`/api/runs?limit=${limit}`),
};
