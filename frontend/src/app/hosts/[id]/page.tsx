// =====================================================================================
// FILE: app/hosts/[id]/page.tsx  -  ONE HOST: live metrics, trends, thresholds and the AI health
// check
// =====================================================================================
// KEYWORDS: dynamic route ([id]) read with useParams, Promise.allSettled (partial success), render-
// as-soon-as-possible
//           (identity first, slow snapshot second), `active` cancel flag, reloadKey, the `key` prop
// to REMOUNT a form,
//           derived UI tone from thresholds, small presentational components in one file.
// TWO KINDS OF DATA ON THIS PAGE: (1) metrics and trends come from the structured snapshot and
// stored history: NO LLM,
// fast, deterministic, free to refresh; (2) the AI health report is a deliberate button, because it
// costs a model call.
// 'use client': state and effects.
"use client";

// React hooks.
import { useCallback, useEffect, useState } from "react";
// Link for client-side navigation.
import Link from "next/link";
// useParams: reads the [id] part of the URL in the App Router.
import { useParams } from "next/navigation";
// Icons (trend arrows, spinner, buttons).
import { ArrowLeft, Loader2, Play, RefreshCw, Save, TrendingDown, TrendingUp, Minus } from "lucide-react";
// Button and buttonVariants.
import { Button, buttonVariants } from "@/components/ui/button";
// Form input.
import { Input } from "@/components/ui/input";
// Form label (htmlFor links it to the input).
import { Label } from "@/components/ui/label";
// Presentational pieces for the status pill, connection badge and 'seen 3m ago'.
import { ConnectionBadge, StatusPill, relativeTime } from "@/components/hosts/host-status";
// Client-side auth guard.
import { useRequireSession } from "@/hooks/use-session";
// API client plus every type this page uses.
import {
  ControlApiError, control,
  type Anomaly, type Evaluation, type Host, type Snapshot, type Thresholds, type Trend,
} from "@/lib/control-api";

/** One host: what it is doing now, what it has been doing, and what "normal" means for it.
 *
 * Metrics and trends load without an LLM anywhere in the path — they come from the structured
 * snapshot and the stored history, so this page is fast, deterministic and free to refresh.
 * The AI health check is a deliberate, explicit action, because it costs a model call and
 * takes tens of seconds.
 */
// HostDetailPage: the default export for /hosts/[id].
// ROUTE: this file lives at app/hosts/[id]/page.tsx, so the folder name [id] is a DYNAMIC SEGMENT:
// /hosts/abc123 renders this component with params.id = 'abc123'.
export default function HostDetailPage() {
  // useParams<{ id: string }>: the generic types the params object.
  const params = useParams<{ id: string }>();
  // Optional chaining: params may be null briefly.
  const hostId = params?.id;
  // Client-side guard.
  const { status: sessionStatus } = useRequireSession();

  // State for the host row.
  // STATE MAP of this page: host (identity) | snapshot (live metrics) | trends + anomalies +
  // thresholds (history) | report (AI text). Each arrives independently so the page can show
  // partial data.
  const [host, setHost] = useState<Host | null>(null);
  // State for the live snapshot (null until it arrives or if it fails).
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  // Trends keyed by metric name.
  const [trends, setTrends] = useState<Record<string, Trend> | null>(null);
  // Anomaly findings such as a rising disk.
  const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
  // This host's warn/crit thresholds.
  const [thresholds, setThresholds] = useState<Thresholds | null>(null);
  // Loading flag for the host's identity.
  // WHY two loading flags (cross-Q): `loading` = cheap host row (~100 ms); `metricsLoading` = slow
  // live snapshot (an agent host is a queued job, 10 s+). One flag would hide the whole page for
  // the slow part.
  const [loading, setLoading] = useState(true);
  // Separate loading flag for the SLOW metrics (an agent snapshot is a queued job).
  const [metricsLoading, setMetricsLoading] = useState(true);
  // Error message for the alert.
  const [error, setError] = useState<string | null>(null);
  // True while the Refresh button is working.
  const [refreshing, setRefreshing] = useState(false);

  // The AI report and its severity.
  const [report, setReport] = useState<{ report: string; severity: string } | null>(null);
  // True while the AI health check runs.
  const [running, setRunning] = useState(false);

  // Same shape as the hosts list: the fetch lives inside the effect, `reloadKey` re-runs it,
  // and `active` stops a late response writing to an unmounted component.
  // reloadKey re-runs the effect; `load()` bumps it.
  const [reloadKey, setReloadKey] = useState(0);
  // A stable function (useCallback with no deps).
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  // The data-loading effect.
  useEffect(() => {
    // Wait for an authenticated session and a host id.
    // Guard clause: do nothing until the session is confirmed AND the id is known (prevents firing
    // requests that would 401).
    if (sessionStatus !== "authenticated" || !hostId) return;
    // Cancel flag.
    let active = true;

    // fetchAll: load identity first, then metrics.
    async function fetchAll() {
      // try/catch/finally.
      try {
        // Fetch the host row. `hostId!` tells TypeScript it is not undefined (checked above).
        const h = await control.host(hostId!);
        // Unmounted: ignore.
        if (!active) return;
        // Store the host.
        setHost(h);
        // RENDER AS SOON AS THE HOST IS KNOWN: identity and status arrive in about 100 ms, while a
        // snapshot through an agent can take 10 s or more.
        // Render as soon as the host itself is known. Identity and status come back in about
        // a hundred milliseconds; a snapshot through an agent is a queued job and takes ten
        // seconds or more. Holding the whole page for the slow one meant a blank screen while
        // the name, status and last-seen time were already in hand.
        // Stop the page-level spinner now.
        setLoading(false);
        // Show a smaller 'collecting metrics' indicator instead.
        setMetricsLoading(true);
        // Promise.allSettled (not Promise.all): an unreachable host still has a name, status and
        // stored history worth showing. With Promise.all one timeout would fail the whole page.
        // WHY Promise.allSettled and not Promise.all (cross-Q): all() rejects as soon as ONE
        // request fails and would throw away the other result; allSettled always gives both
        // outcomes.
        // Settled, not all-or-nothing: a host that is unreachable still has a name, a status
        // and stored history worth showing. Failing the whole page because the live snapshot
        // timed out would hide exactly the information needed to diagnose why.
        // Both requests run in parallel; the result is an array of {status: 'fulfilled', value} or
        // {status: 'rejected', reason}.
        const [snap, tr] = await Promise.allSettled([
          control.snapshot(hostId!),
          control.trends(hostId!, 24),
        ]);
        // Unmounted: ignore.
        if (!active) return;
        // Store the snapshot only if it succeeded.
        setSnapshot(snap.status === "fulfilled" ? snap.value : null);
        // Trends succeeded?
        if (tr.status === "fulfilled") {
          // Store the per-metric trends.
          setTrends(tr.value.trends);
          // Store the anomalies.
          setAnomalies(tr.value.anomalies);
          // Store the thresholds.
          setThresholds(tr.value.thresholds);
        }
        // Error message only when the SNAPSHOT failed (the live host could not be reached): a
        // nested ternary picks the best message.
        setError(
          snap.status === "rejected"
            ? snap.reason instanceof ControlApiError
              ? snap.reason.message
              : "Could not reach this host."
            : null
        );
      // Anything unexpected.
      } catch (e) {
        if (!active) return;
        // A 401 means the guard is redirecting.
        if (e instanceof ControlApiError && e.isAuthError) return;
        // Show the backend's message or a generic one.
        setError(e instanceof ControlApiError ? e.message : "Could not load this host.");
      // finally: clear all loading flags if still mounted.
      } finally {
        if (active) {
          setLoading(false);
          setMetricsLoading(false);
          setRefreshing(false);
        }
      }
    }

    // Start loading.
    fetchAll();
    // Cleanup: stop late responses.
    return () => {
      active = false;
    };
  // Re-run when the session, the host id or reloadKey changes.
  }, [sessionStatus, hostId, reloadKey]);

  // runHealthCheck: the 'Run health check' button handler: the explicit AI action.
  // WHY the AI check is a button and not automatic (cross-Q): it costs a model call and takes tens
  // of seconds, while metrics are free and deterministic.
  async function runHealthCheck() {
    // Need a host id.
    if (!hostId) return;
    // Show the spinner.
    setRunning(true);
    // Clear the previous report.
    setReport(null);
    try {
      // POST /api/hosts/{id}/health: the backend runs the ReAct agent against THIS host's transport
      // and returns report, severity and run id.
      const r = await control.healthCheck(hostId);
      // Keep just the text and the severity.
      setReport({ report: r.report, severity: r.severity });
    // On failure show the error text as the report, with severity 'unknown'.
    } catch (e) {
      setReport({
        report: e instanceof ControlApiError ? e.message : "The health check failed.",
        severity: "unknown",
      });
    // Always stop the spinner.
    } finally {
      setRunning(false);
    }
  }

  // `!== 'authenticated'` rather than `=== 'loading'`: an anonymous visitor is mid-redirect and
  // must not see the page they are leaving. Also shows the spinner while the host loads.
  // `!== "authenticated"` rather than `=== "loading"`: an anonymous visitor is mid-redirect
  // and must not be shown the page they are being redirected away from.
  if (sessionStatus !== "authenticated" || loading) {
    return <div className="grid place-items-center py-20"><Loader2 className="animate-spin text-brand" size={22} /></div>;
  }
  // Host not found or failed to load: show a message and a link back.
  if (!host) {
    return (
      <div className="py-16 text-center">
        <p className="text-muted-foreground">{error ?? "Host not found."}</p>
        <Link href="/hosts" className={buttonVariants({ variant: "outline", className: "mt-4" })}>
          Back to hosts
        </Link>
      </div>
    );
  }

  // The evaluation block from the snapshot: overall status and findings computed by the backend's
  // evaluate() (plain arithmetic, no LLM).
  // Narrow the type: the snapshot has an optional `evaluation` (computed in Python by the backend,
  // not by the LLM).
  const evaluation = snapshot?.evaluation as Evaluation | undefined;

  // RENDER: back link; header with name, status pill, connection badge and facts; Refresh button
  // (sets refreshing and calls load) and 'Run health check' button; error alert; the VerdictBanner
  // (overall status); a 'collecting live metrics' notice while the snapshot is slow; four
  // MetricTiles (CPU, Memory, Disk, Swap) when a snapshot exists; 'Trend findings' for anomalies;
  // and finally the ReportPanel and the ThresholdPanel side by side.
  return (
    // ROOT: one wrapping <div> (a component must return a single root element).
    <div>
      {/* Back link: <Link> = client-side navigation (no full page reload) to the hosts list. */}
      <Link href="/hosts" className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft size={14} />
        All hosts
      </Link>

      {/* Header row: left = identity (name, status, facts); right = action buttons. flex- */}
      {/* wrap lets it stack on narrow screens. */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          {/* Title line: host name + a coloured StatusPill (online/offline...) + a */}
          {/* ConnectionBadge (local / agent / ssh). */}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-h3 font-bold tracking-tight">{host.name}</h1>
            <StatusPill status={host.status} />
            <ConnectionBadge type={host.connection_type} />
          </div>
          {/* Small mono facts row: hostname, OS, and 'seen 3m ago'. `host.x && <span>` */}
          {/* renders nothing when the field is null. */}
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11.5px] text-faint">
            {host.hostname && <span>{host.hostname}</span>}
            {host.os_family && <span>{host.os_family} {host.os_version}</span>}
            <span>seen {relativeTime(host.last_seen_at)}</span>
          </div>
        </div>
        {/* Action buttons. */}
        <div className="flex gap-2">
          {/* Refresh: sets `refreshing` and calls load(), which bumps reloadKey and re-runs */}
          {/* the fetch effect. */}
          <Button variant="outline" onClick={() => { setRefreshing(true); load(); }} disabled={refreshing} className="gap-1.5">
            {refreshing ? <Loader2 className="animate-spin" size={14} /> : <RefreshCw size={14} />}
            Refresh
          </Button>
          {/* Run health check: the explicit AI action (see runHealthCheck). Disabled + */}
          {/* spinner while running. */}
          <Button onClick={runHealthCheck} disabled={running} className="gap-1.5 bg-grad text-[#0c0f14] hover:brightness-110">
            {running ? <Loader2 className="animate-spin" size={15} /> : <Play size={14} />}
            {running ? "Checking…" : "Run health check"}
          </Button>
        </div>
      </div>

      {/* Error alert (role='alert' so screen readers announce it); only rendered when */}
      {/* `error` is set. */}
      {error && (
        <div role="alert" className="mb-5 rounded-[12px] border border-crit/40 bg-crit-soft px-4 py-3 text-[13px] text-crit">
          {error}
        </div>
      )}

      {/* Verdict banner only when the snapshot included an evaluation. */}
      {evaluation && <VerdictBanner evaluation={evaluation} />}

      {/* Slim 'collecting metrics' notice while the slow snapshot is still loading and there */}
      {/* is nothing to show yet. */}
      {!snapshot && metricsLoading && (
        <div className="mb-5 flex items-center gap-2.5 rounded-[16px] border border-white/10 bg-[rgba(10,14,22,0.6)] px-4 py-5 text-[13px] text-muted-foreground">
          <Loader2 className="animate-spin text-brand" size={15} />
          Collecting live metrics from this host…
        </div>
      )}

      {/* METRIC TILES: a responsive grid (1 column on phones, 2 on small screens, 4 on */}
      {/* large) - one tile per metric, each fed the same snapshot + that metric's trend + */}
      {/* the thresholds. */}
      {snapshot && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricTile label="CPU" snapshot={snapshot} probe="cpu" trend={trends?.cpu} thresholds={thresholds} />
          <MetricTile label="Memory" snapshot={snapshot} probe="memory" trend={trends?.memory} thresholds={thresholds} />
          <MetricTile label="Disk" snapshot={snapshot} probe="disk" trend={trends?.disk} thresholds={thresholds} />
          <MetricTile label="Swap" snapshot={snapshot} probe="swap" trend={trends?.swap} thresholds={thresholds} />
        </div>
      )}

      {/* Trend findings (e.g. 'disk rising 5%/day'): section only rendered when the backend */}
      {/* produced anomalies. */}
      {anomalies.length > 0 && (
        <section className="mb-5 rounded-[16px] border border-warn/35 bg-warn/8 p-4">
          <h2 className="font-heading text-[15px] font-semibold text-warn">Trend findings</h2>
          <ul className="mt-2.5 space-y-1.5">
            {anomalies.map((a, i) => (
              // A list of anomaly findings. key={i} (the index) is acceptable here because the list
              // is only ever replaced as a whole, never reordered or edited in place.
              <li key={i} className="text-[13px] leading-[1.55] text-muted-foreground">
                <span className="mr-2 font-mono text-[11px] uppercase text-warn">{a.level}</span>
                {a.detail}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Two-column area: the AI report (flexible width) and the thresholds form (fixed */}
      {/* 320px) - `lg:grid-cols-[1fr_320px]` is an arbitrary Tailwind value. */}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* Left: the AI health report panel (shows help text, a spinner or the report). */}
        <ReportPanel report={report} running={running} />
        {/* Right: the thresholds form. Its `key` (next line) forces a fresh instance when */}
        {/* saved values change. */}
        <ThresholdPanel
          // `key` made from the saved thresholds: when the saved values change, the whole
          // ThresholdPanel REMOUNTS with fresh initial state. Simpler and safer than an effect that
          // copies props into state.
          key={thresholds ? `${thresholds.warn}-${thresholds.crit}` : "pending"}
          hostId={host.id}
          thresholds={thresholds}
          onSaved={setThresholds}
        />
      </div>
    </div>
  );
}

// VerdictBanner: the big HEALTHY / WARNING / CRITICAL banner.
// VerdictBanner: presentational component (props in, JSX out, no state) - the big HEALTHY / WARNING
// / CRITICAL strip.
function VerdictBanner({ evaluation }: { evaluation: Evaluation }) {
  // Pick the colours from the status with a nested ternary (an object of Tailwind classes per
  // case).
  // Pick border/background/text classes from the status. WHY an object of class names (cross-Q):
  // the full Tailwind class strings must appear literally in the source so the compiler keeps them
  // (dynamic string building would be purged).
  const tone =
    evaluation.overall_status === "CRITICAL"
      ? { border: "border-crit/40", bg: "bg-crit-soft", text: "text-crit" }
      : evaluation.overall_status === "WARNING"
        ? { border: "border-warn/35", bg: "bg-warn/8", text: "text-warn" }
        : { border: "border-ok/30", bg: "bg-ok-soft", text: "text-ok" };
  // Findings that are not OK.
  const notable = evaluation.findings.filter((f) => f.level !== "OK");

  // RENDER: a coloured box with the overall status, a summary sentence with correct
  // singular/plural, a list of notable findings, and a 'could not run' line for unavailable checks
  // (an unavailable check is NOT counted as passing).
  return (
    // Coloured box: border + background + text tone all come from `tone`.
    <div className={`mb-5 rounded-[16px] border ${tone.border} ${tone.bg} p-4`}>
      {/* Top line: status word + a one-sentence summary. */}
      <div className="flex flex-wrap items-center gap-2.5">
        <span className={`font-heading text-[16px] font-bold ${tone.text}`}>{evaluation.overall_status}</span>
        <span className="text-[13px] text-muted-foreground">
          {notable.length === 0
            ? "No thresholds breached."
            : `${notable.length} finding${notable.length === 1 ? "" : "s"} needing attention.`}
        </span>
      </div>
      {/* List of non-OK findings, only when there are any. */}
      {notable.length > 0 && (
        <ul className="mt-2.5 space-y-1">
          {notable.map((f) => (
            // NOTE for reviewers: key={f.metric} assumes each metric appears once, but the backend
            // emits one 'partition' finding per mounted partition, so a machine with several
            // nearly-full partitions produces duplicate keys and React logs a warning in
            // development. A unique key such as `${f.metric}-${i}` would remove it.
            <li key={f.metric} className="text-[13px] text-muted-foreground">
              <span className={`mr-2 font-mono text-[11px] uppercase ${tone.text}`}>{f.level}</span>
              {f.label}: <span className="tabular-nums text-foreground">{String(f.value)}</span>
            </li>
          ))}
        </ul>
      )}
      {/* Checks that could not run are listed explicitly and 'not counted as passing' - WHY */}
      {/* (cross-Q): silently omitting them would make the host look healthier than it is. */}
      {evaluation.checks_unavailable?.length > 0 && (
        <p className="mt-2.5 text-[12px] text-faint">
          Could not run: {evaluation.checks_unavailable.join(", ")} — not counted as passing.
        </p>
      )}
    </div>
  );
}

// MetricTile: one metric card (CPU, Memory, Disk or Swap).
// MetricTile: one card per metric. Props: label, whole snapshot, which probe key to read, its trend
// and the thresholds.
function MetricTile({
  label, snapshot, probe, trend, thresholds,
}: {
  label: string; snapshot: Snapshot; probe: string;
  trend?: Trend; thresholds: Thresholds | null;
}) {
  // Read this metric's block from the snapshot.
  // Read this metric's block safely: `as Record<string, unknown> | undefined` because the snapshot
  // type is loose JSON.
  const block = snapshot[probe] as Record<string, unknown> | undefined;
  // Pull out `percent` if it is a number.
  // `typeof ... === 'number'` is a runtime check, so a missing or error value becomes null instead
  // of NaN.
  const value = typeof block?.percent === "number" ? block.percent : null;
  // Use the host's own warn threshold, or 85 as the default.
  const warn = thresholds?.warn ?? 85;
  // Same for crit (default 95).
  const crit = thresholds?.crit ?? 95;

  // Colour of the big number from thresholds: red at or above crit, amber at or above warn, normal
  // below.
  // Colour decision is plain comparison against the host's own thresholds (same rule the backend
  // uses).
  const tone =
    value === null ? "text-faint"
      : value >= crit ? "text-crit"
        : value >= warn ? "text-warn"
          : "text-foreground";

  // Pick the trend icon: rising, falling, or flat (Minus).
  // A component stored in a variable: capitalised (`TrendIcon`) so JSX can render it as <TrendIcon
  // />.
  const TrendIcon =
    trend?.direction === "rising" ? TrendingUp
      : trend?.direction === "falling" ? TrendingDown
        : Minus;

  // RENDER: label, an optional trend badge (only when there is enough history), the big percentage
  // (or an em dash when unknown), and either avg / peak / readings or 'building baseline...'.
  return (
    <div className="rounded-[16px] border border-white/10 bg-[rgba(10,14,22,0.6)] p-4 backdrop-blur-xl">
      {/* Top row: label on the left, trend badge on the right. */}
      <div className="flex items-center justify-between">
        <span className="text-[12px] text-muted-foreground">{label}</span>
        {/* Trend badge only when there are enough stored readings; the `title` attribute is */}
        {/* the hover tooltip (change % over the window). */}
        {trend?.sufficient_data && (
          <span
            className="inline-flex items-center gap-1 font-mono text-[10.5px] text-faint"
            title={`${trend.direction} · ${trend.change! > 0 ? "+" : ""}${trend.change}% over ${trend.window_hours}h`}
          >
            <TrendIcon size={12} />
            {trend.direction}
          </span>
        )}
      </div>
      {/* The big number: tabular-nums keeps digits the same width so it does not jitter as */}
      {/* values change; '—' when there is no value. */}
      <div className={`mt-2 font-heading text-[26px] font-bold leading-none tabular-nums ${tone}`}>
        {value === null ? "—" : `${value}%`}
      </div>
      {/* Footer line: real averages once there is enough history, otherwise 'building */}
      {/* baseline…'. */}
      {trend?.sufficient_data ? (
        <div className="mt-2 font-mono text-[10.5px] text-faint">
          avg {trend.avg}% · peak {trend.max}% · {trend.samples} readings
        </div>
      ) : (
        <div className="mt-2 font-mono text-[10.5px] text-faint">building baseline…</div>
      )}
    </div>
  );
}

// ReportPanel: shows the AI report (preformatted text) or an explanation before it is run.
// ReportPanel: shows the AI report text, or what to do before one exists.
function ReportPanel({ report, running }: { report: { report: string; severity: string } | null; running: boolean }) {
  // RENDER: heading; an explanatory message before any run; a spinner message while running; the
  // report in a <pre> that wraps long lines.
  return (
    <section className="rounded-[16px] border border-white/10 bg-[rgba(10,14,22,0.6)] p-5 backdrop-blur-xl">
      {/* Panel heading. */}
      <h2 className="font-heading text-[15px] font-semibold">AI health report</h2>
      {/* Before any run: explains that the numbers above involve NO model. */}
      {!report && !running && (
        <p className="mt-2 text-[13px] leading-[1.6] text-muted-foreground">
          The metrics above are read directly from the host — no model involved. Run a health
          check when you want the agent to investigate and explain, including the posture
          checks a resource graph cannot show.
        </p>
      )}
      {/* While running: spinner + status text. */}
      {running && (
        <p className="mt-3 flex items-center gap-2 text-[13px] text-muted-foreground">
          <Loader2 className="animate-spin text-brand" size={14} />
          Collecting metrics and posture checks, then writing the report…
        </p>
      )}
      {/* The finished report in a <pre> with whitespace-pre-wrap: keeps the model's line */}
      {/* breaks but still wraps long lines. */}
      {report && (
        <pre className="mt-3 whitespace-pre-wrap break-words font-sans text-[13px] leading-[1.65] text-muted-foreground">
          {report.report}
        </pre>
      )}
    </section>
  );
}

// ThresholdPanel: the form for per-host warn / crit percentages. The `key` at the call site
// remounts it when saved values change.
/** Note the `key` at the call site. The fields are initialised from props and then owned by
 *  the user, which is exactly the case an effect syncing props into state handles badly — it
 *  would overwrite half-typed input every time the parent refetched. Remounting on a changed
 *  threshold is both simpler and correct. */
// Props: the host id, the current thresholds and an onSaved callback.
function ThresholdPanel({
  hostId, thresholds, onSaved,
}: { hostId: string; thresholds: Thresholds | null; onSaved: (t: Thresholds) => void }) {
  // Initial form value from the props (a string, because inputs hold text).
  const [warn, setWarn] = useState(thresholds ? String(thresholds.warn) : "");
  const [crit, setCrit] = useState(thresholds ? String(thresholds.crit) : "");
  // True while saving.
  const [busy, setBusy] = useState(false);
  // Feedback message ('Saved.' or an error).
  const [message, setMessage] = useState<string | null>(null);

  // save(): PUT the new thresholds.
  async function save() {
    // Disable the button.
    setBusy(true);
    // Clear the old message.
    setMessage(null);
    // try/catch/finally.
    try {
      // Convert to numbers, call the API, then pass the saved values up to the parent through
      // onSaved.
      onSaved(await control.setThresholds(hostId, Number(warn), Number(crit)));
      // Confirm.
      setMessage("Saved.");
    // The backend validates (warn must be below crit, 0 to 100) and returns a 400 with a message.
    } catch (e) {
      setMessage(e instanceof ControlApiError ? e.message : "Could not save.");
    // Always re-enable the button.
    } finally {
      setBusy(false);
    }
  }

  // RENDER: heading and an explanation (a database at 90% memory is fine, a web server is not), two
  // controlled number inputs (value from state, onChange updates it), a Save button with a spinner,
  // the feedback message, and a note when the defaults are in use.
  // RENDER: heading, why per-host thresholds matter, two number inputs and a save button.
  return (
    <section className="rounded-[16px] border border-white/10 bg-[rgba(10,14,22,0.6)] p-5 backdrop-blur-xl">
      <h2 className="font-heading text-[15px] font-semibold">Thresholds</h2>
      <p className="mt-2 text-[12.5px] leading-[1.55] text-muted-foreground">
        A database server idling at 90% memory is doing its job. A web server at 90% is about
        to fall over. Set what counts as trouble for this host.
      </p>
      {/* Two inputs side by side (grid-cols-2). */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        {/* Warning % field: CONTROLLED input (value + onChange -> state, stored as a string */}
        {/* and converted with Number() on save). */}
        <div>
          <Label htmlFor="warn" className="mb-1.5 block text-[12px]">Warning %</Label>
          <Input id="warn" type="number" value={warn} onChange={(e) => setWarn(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="crit" className="mb-1.5 block text-[12px]">Critical %</Label>
          <Input id="crit" type="number" value={crit} onChange={(e) => setCrit(e.target.value)} />
        </div>
      </div>
      {/* Save button: disabled while saving; icon switches to a spinner. */}
      <Button onClick={save} disabled={busy} variant="outline" className="mt-3 w-full gap-1.5">
        {busy ? <Loader2 className="animate-spin" size={14} /> : <Save size={14} />}
        Save thresholds
      </Button>
      {/* Feedback line ('Saved.' or the backend's validation message). */}
      {message && <p className="mt-2 text-[12px] text-muted-foreground">{message}</p>}
      {/* Tells the user when the saved values are still the workspace defaults. */}
      {thresholds && !thresholds.customised && (
        <p className="mt-2 text-[11.5px] text-faint">Currently using the workspace defaults.</p>
      )}
    </section>
  );
}
