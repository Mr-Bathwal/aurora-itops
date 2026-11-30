// =====================================================================================
// FILE: lib/api.ts  -  THE "LEGACY" API CLIENT (agents, orchestrator, auto-remediate)
// =====================================================================================
// WHAT IT IS: one small fetch wrapper `request<T>()` plus an `api` object with a typed function per
// endpoint.
// KEYWORDS: generic function request<T>, TypeScript types for every response, custom Error class
// (ApiError),
//           fetch + try/catch for a network failure, FastAPI `detail` message, encodeURIComponent,
// JSON body.
// HOW IT CONNECTS: the hooks (use-run-agent, use-backend-status) call `api.*`. Authenticated routes
// (hosts, runs,
//           trends) live in control-api.ts, which sends the session cookie.
// Base URL of the FastAPI backend. NEXT_PUBLIC_ means the value is inlined into the browser bundle;
// it defaults to localhost:8000 for development. `??` (nullish coalescing) only falls back on
// undefined/null.
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// Shape of GET /api/vitals: three percentages.
export type Vitals = {
  cpu: number;
  memory: number;
  disk: number;
};

// A DISCRIMINATED UNION: `type` says which variant it is. A tool_call has name+args; a tool_result
// has name+content. TypeScript narrows on `type`.
export type TraceStep =
  | { type: "tool_call"; name: string; args: Record<string, unknown> }
  | { type: "tool_result"; name: string; content: string };

// Shape of an agent run: the final report text and the list of trace steps (what the model did).
export type AgentReport = {
  report: string;
  trace: TraceStep[];
};

// Shape of /api/orchestrate: the answer and which specialist the router chose (a string-literal
// union).
export type OrchestrateResult = {
  report: string;
  agent: "health" | "log" | "backup" | "unknown";
};

// Shape of /api/auto-remediate: final report plus the intermediate state of the chain.
export type AutoRemediateResult = {
  report: string;
  diagnosis: string;
  needs_backup: boolean;
  remediation: string | null;
};

// ApiError: a custom Error subclass so callers can read .status and .path, not just a message.
// WHY a separate ApiError AND ControlApiError (cross-Q): api.ts talks to the original single-
// machine endpoints and sends no cookies; control-api.ts is the authenticated, host-scoped client.
// Keeping them apart avoids a `credentials` flag on every call.
class ApiError extends Error {
  // TypeScript PARAMETER PROPERTIES: `public path` and `public status` automatically become fields.
  constructor(
    public path: string,
    public status: number,
    message: string
  ) {
    // Call the base Error constructor with the human-readable message.
    super(message);
    // Name used in logs and by instanceof-free checks.
    this.name = "ApiError";
  }
}

// request<T>: a GENERIC wrapper. The caller says what shape the JSON should have, e.g.
// request<AgentReport>(...).
// WHY a generic request<T> helper (cross-Q): fetch + JSON headers + error mapping is written once;
// each endpoint below is then a one-liner with a typed result.
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // Declared first so it can be used after the try/catch.
  let res: Response;
  // try/catch ONLY around the network call, so a network failure is separated from an HTTP error.
  try {
    // fetch the full URL with the caller's options.
    res = await fetch(`${API_URL}${path}`, {
      // Spread the caller's options...
      ...init,
      // ...and always send JSON. `...init?.headers` lets a caller add headers without losing
      // Content-Type.
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  // fetch REJECTS only on a network problem (server down, CORS block, DNS).
  } catch {
    // status 0 marks 'never reached the server'. NOTE: a CORS-blocked 500 also lands here, which is
    // the bug api.py's exception handler avoids.
    throw new ApiError(path, 0, `Can't reach the backend at ${API_URL}. Is it running?`);
  }
  // res.ok is false for 4xx and 5xx statuses.
  if (!res.ok) {
    // Prefer the SERVER's own explanation. FastAPI puts it in `detail`, and for a rate limit or a
    // rejected tool call it says what to do next.
    // Prefer the server's own explanation. FastAPI puts it in `detail`, and for the failures
    // an operator actually hits — the model provider's rate limit, a rejected tool call — it
    // says what to do next, which `500 Internal Server Error` never does.
    // Try to read the JSON body.
    const detail = await res
      .json()
      // Use `detail` only when it is a string.
      .then((b) => (typeof b?.detail === "string" ? b.detail : null))
      // If the body is not JSON, fall back to null.
      .catch(() => null);
    // Throw an ApiError with the best message available.
    throw new ApiError(path, res.status, detail ?? `${path} failed with ${res.status} ${res.statusText}`);
  }
  // Success: parse the JSON and return it as T.
  return res.json();
}

// The `api` object: one typed function per backend endpoint. Hooks call these.
// WHY a plain object of functions (cross-Q): simple to import (`api.systemHealth()`), easy to mock
// in tests, no class or state needed.
export const api = {
  // Poll target for the backend-status indicator.
  vitals: () => request<Vitals>("/api/vitals"),
  // System Health agent; optional query is URL-encoded so spaces and symbols are safe.
  systemHealth: (query?: string) =>
    request<AgentReport>(`/api/system-health${query ? `?query=${encodeURIComponent(query)}` : ""}`),
  // Log Analyzer agent.
  logAnalysis: () => request<AgentReport>("/api/log-analysis"),
  // Backup & DR agent. POST because it can change things.
  // POST (not GET) for the backup agent: it can CHANGE things, and GET requests must be
  // safe/repeatable.
  backup: () => request<AgentReport>("/api/backup", { method: "POST" }),
  // Orchestrator: plain English in, the router picks the agent.
  orchestrate: (userRequest: string) =>
    // POST with a JSON body.
    request<OrchestrateResult>("/api/orchestrate", {
      method: "POST",
      body: JSON.stringify({ request: userRequest }),
    }),
  /** `userRequest` steers the chain: it reaches the Log Analyzer's brief and the router that
   *  decides whether Backup & DR runs. Omitting it runs the default sweep. */
  // Auto-remediate: the diagnose -> decide -> act -> verify chain. The request steers the Log
  // Analyzer and the router.
  autoRemediate: (userRequest?: string) =>
    request<AutoRemediateResult>("/api/auto-remediate", {
      method: "POST",
      // `userRequest ?? null`: send null when no request was typed, so the default sweep runs.
      body: JSON.stringify({ request: userRequest ?? null }),
    }),
};

// Also export the class so callers can use `instanceof ApiError`.
export { ApiError };
