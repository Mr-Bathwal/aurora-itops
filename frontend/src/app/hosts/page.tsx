// =====================================================================================
// FILE: app/hosts/page.tsx  -  THE FLEET INVENTORY PAGE (/hosts)  [Client Component]
// =====================================================================================
// KEYWORDS: useRequireSession (client-side auth guard), POLLING with setInterval every 6 s inside
// useEffect,
//           Promise.all with a per-call .catch (one failure must not hide the host list), `active`
// cancel flag,
//           reloadKey pattern, useCallback, early return for loading/unauthenticated,
// window.confirm,
//           conditional rendering (loading / empty / list), list rendering with map + key, framer-
// motion stagger.
// WHY POLL: enrolment is asynchronous (the agent must start, enrol and check in), so 'awaiting
// enrolment' must turn
// into 'online' by itself, without anyone pressing refresh.
// 'use client': state, effects and window APIs.
"use client";

// React hooks.
import { useCallback, useEffect, useState } from "react";
// next/link: client-side navigation links.
import Link from "next/link";
// framer-motion for the staggered row animation.
import { motion } from "framer-motion";
// Icons.
import { Activity, Loader2, Plus, RefreshCw, Server, Trash2 } from "lucide-react";
// Page header.
import { PageHeader } from "@/components/aurora/page-header";
// Button and `buttonVariants` (the button's class generator, used to style a Link like a button).
import { Button, buttonVariants } from "@/components/ui/button";
// The 'Connect a server' dialog (agent or SSH).
import { AddHostDialog } from "@/components/hosts/add-host-dialog";
// Small presentational pieces: connection badge, status pill, relative time ('3m ago').
import { ConnectionBadge, StatusPill, relativeTime } from "@/components/hosts/host-status";
// The guard hook: redirects anonymous visitors to /login.
import { useRequireSession } from "@/hooks/use-session";
// The authenticated API client and its types.
import { ControlApiError, control, type CollectorStatus, type Host } from "@/lib/control-api";

// ROUTE: app/hosts/page.tsx = the /hosts URL. PATTERN: guard hook -> polling effect -> list UI ->
// modal. KEYWORDS: setInterval polling, Promise.all, `active` flag, reloadKey, optimistic-free
// refresh via load().
/** The fleet inventory — every machine this organisation has connected.
 *
 * Polls while mounted. Enrolment is asynchronous by nature (the agent has to start, enrol and
 * check in), so a host that says "awaiting enrolment" has to become "online" without anyone
 * reaching for the refresh button, or the flow feels broken exactly when it is working.
 */
// How often the list refreshes: every 6 seconds.
// WHY polling (cross-Q): an agent enrols ASYNCHRONOUSLY (it must start, enrol, check in), so
// 'awaiting enrolment' has to turn 'online' by itself. Simple setInterval beats WebSockets here: no
// server push infrastructure, 6 s latency is fine for an inventory.
const POLL_MS = 6000;

// HostsPage: the default export Next.js renders for /hosts.
export default function HostsPage() {
  // Only the status is needed from the session hook. Renaming with `status: sessionStatus` avoids
  // clashing with other variables.
  const { status: sessionStatus } = useRequireSession();
  // The list of hosts, starting empty.
  const [hosts, setHosts] = useState<Host[]>([]);
  // Collector status (the background collection health chip).
  const [collector, setCollector] = useState<CollectorStatus | null>(null);
  // True until the first load finishes (shows the spinner).
  const [loading, setLoading] = useState(true);
  // Error message for the red alert.
  const [error, setError] = useState<string | null>(null);
  // Is the Add Host dialog open?
  const [showAdd, setShowAdd] = useState(false);
  // Id of the host currently being tested (shows a spinner on its button), or null.
  const [testing, setTesting] = useState<string | null>(null);

  // Bumping this re-runs the effect below. The fetch lives inside the effect rather than in
  // a useCallback the effect calls, which is what the React Compiler's set-state-in-effect
  // rule wants — and the `active` guard it makes room for is worth having regardless, since
  // a poll landing after unmount would otherwise setState on a dead component.
  // reloadKey: bumping it re-runs the effect below (a manual refresh).
  const [reloadKey, setReloadKey] = useState(0);
  // load(): a stable function (useCallback with no deps) that bumps reloadKey. It is passed to
  // children as onAdded and used by Refresh.
  // WHY pass `load` down as a callback (cross-Q): children (the dialog, rows) can ask the parent to
  // refetch without owning the data or the fetching logic.
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  // Polling effect.
  useEffect(() => {
    // Do nothing until the session is confirmed authenticated (no 401 flood while the guard
    // redirects).
    if (sessionStatus !== "authenticated") return;
    // Cancel flag, flipped in the cleanup.
    let active = true;

    // fetchAll: load the hosts AND the collector status.
    async function fetchAll() {
      // try/catch/finally.
      try {
        // Promise.all runs both requests IN PARALLEL. Array destructuring pulls out `hosts`
        // (renamed `list`) and the collector result.
        // Promise.all (not allSettled): the hosts list is essential, so if it fails we WANT the
        // catch block; the collector call guards itself with .catch(() => null).
        const [{ hosts: list }, coll] = await Promise.all([
          control.hosts(),
          // The collector call has its own .catch(() => null), so a collector failure cannot hide
          // the host list.
          control.collector().catch(() => null),
        ]);
        // Unmounted while waiting: ignore the result.
        if (!active) return;
        // Store the hosts.
        setHosts(list);
        // Store the collector status.
        setCollector(coll);
        // Clear the error.
        setError(null);
      // Any failure lands here.
      } catch (e) {
        if (!active) return;
        // A 401 means the guard is already redirecting to /login: say nothing.
        if (e instanceof ControlApiError && e.isAuthError) return; // the guard is redirecting
        // Otherwise show the backend's message or a generic one.
        setError(e instanceof ControlApiError ? e.message : "Could not load hosts.");
      // finally: hide the loading spinner after the first attempt, success or failure.
      } finally {
        if (active) setLoading(false);
      }
    }

    // Fetch immediately on mount...
    fetchAll();
    // ...and then every 6 seconds. window.setInterval returns a number id.
    // WHY setInterval + clearInterval in the cleanup (cross-Q): without the cleanup the timer would
    // keep running after the user navigates away (a memory/network leak).
    const id = window.setInterval(fetchAll, POLL_MS);
    // Cleanup on unmount or before the effect re-runs.
    return () => {
      // Stop late responses from touching state.
      active = false;
      // Stop the timer so polling never leaks.
      window.clearInterval(id);
    };
  // Re-run the effect when the session status or reloadKey changes.
  }, [sessionStatus, reloadKey]);

  // testHost: the Test button handler.
  async function testHost(id: string) {
    // Remember which host is being tested (spinner).
    setTesting(id);
    // try/finally so the spinner always clears.
    try {
      // POST /api/hosts/{id}/test.
      await control.testHost(id);
      // Refresh the list so the status updates.
      load();
    } finally {
      // Clear the testing state.
      setTesting(null);
    }
  }

  // removeHost: delete a host.
  async function removeHost(host: Host) {
    // window.confirm: a native confirm dialog. Cancel returns early.
    // window.confirm = the native browser confirm dialog: simplest guard against an accidental
    // destructive click (a custom modal would be more polished but is more code).
    if (!window.confirm(`Remove "${host.name}"? Its history and metrics go with it.`)) return;
    try {
      // DELETE /api/hosts/{id}.
      await control.deleteHost(host.id);
      // Refresh the list.
      load();
    } catch (e) {
      // Show a readable error.
      setError(e instanceof ControlApiError ? e.message : "Could not remove the host.");
    }
  }

  // EARLY RETURN while the session is not authenticated. An anonymous visitor is mid-redirect, and
  // rendering the real page would flash the heading and empty state first. Anything short of
  // 'authenticated' shows the spinner.
  // Not just "loading". An anonymous visitor is mid-redirect, and falling through to the
  // real markup meant the guarded page rendered in full — heading, empty state and all —
  // before the navigation landed. Anything short of authenticated shows the spinner.
  // EARLY RETURN pattern: the rest of the function (the real markup) only runs for an authenticated
  // user.
  if (sessionStatus !== "authenticated") return <CentredSpinner />;

  // RENDER, top to bottom: PageHeader; a toolbar with 'Connect a server' (opens the dialog),
  // 'Refresh' (calls load) and the collector chip; an error alert (role='alert' for screen readers)
  // when there is an error; then a three-way conditional: loading -> spinner, no hosts ->
  // EmptyState, otherwise a list of HostRow components (hosts.map with key={host.id}, wrapped in
  // motion.div with a staggered fade-in capped at 6 rows); finally the AddHostDialog when showAdd
  // is true.
  return (
    // ROOT <div>: a component returns ONE root; everything below is its children.
    <div>
      {/* Page header: eyebrow label + title + subtitle (shared PageHeader component keeps */}
      {/* every page consistent). */}
      <PageHeader
        eyebrow="Fleet"
        title="Hosts"
        subtitle="Every server connected to this workspace. Agents reach out to us; SSH hosts we reach out to."
      />

      {/* Toolbar row: primary action, refresh, and the collector status chip pushed to the */}
      {/* right (`ml-auto` on the chip). */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        {/* Opens the Add-host dialog by setting `showAdd` to true. */}
        <Button onClick={() => setShowAdd(true)} className="gap-1.5 bg-grad text-[#0c0f14] hover:brightness-110">
          <Plus size={15} />
          Connect a server
        </Button>
        {/* Manual refresh: load() bumps reloadKey which re-runs the polling effect */}
        {/* immediately. */}
        <Button variant="outline" onClick={load} className="gap-1.5">
          <RefreshCw size={14} />
          Refresh
        </Button>
        {/* Collector chip only when the collector status request succeeded. */}
        {collector && <CollectorChip collector={collector} />}
      </div>

      {/* Error alert (role='alert' for screen readers). */}
      {error && (
        <div role="alert" className="mb-5 rounded-[12px] border border-crit/40 bg-crit-soft px-4 py-3 text-[13px] text-crit">
          {error}
        </div>
      )}

      {/* THREE-WAY RENDER with a nested ternary: loading -> spinner; no hosts -> empty */}
      {/* state; otherwise the list. (Order matters: check loading before 'empty' so the */}
      {/* empty state never flashes during the first fetch.) */}
      {loading ? (
        <CentredSpinner />
      ) : hosts.length === 0 ? (
        <EmptyState onAdd={() => setShowAdd(true)} />
      ) : (
        <div className="grid gap-3">
          {/* LIST RENDERING: .map over hosts. `key={host.id}` (a stable unique id, not the */}
          {/* index) lets React reuse each row's DOM when the list changes. Each row */}
          {/* fades/slides in with a delay of index x 0.04 s, capped at 6 so long lists do */}
          {/* not take forever. */}
          {hosts.map((host, i) => (
            <motion.div
              key={host.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: Math.min(i, 6) * 0.04 }}
            >
              {/* One row per host. `testing` is a boolean for THIS row only; onTest/onRemove */}
              {/* are closures that bind this host. */}
              <HostRow
                host={host}
                testing={testing === host.id}
                onTest={() => testHost(host.id)}
                onRemove={() => removeHost(host)}
              />
            </motion.div>
          ))}
        </div>
      )}

      {/* The dialog is mounted only while `showAdd` is true (so its form state resets every */}
      {/* time it opens). onAdded={load} refreshes the list after a host is created. */}
      {showAdd && <AddHostDialog onClose={() => setShowAdd(false)} onAdded={load} />}
    </div>
  );
}

// HostRow: ONE row of the inventory. Props: the host, whether it is being tested, and two
// callbacks.
// HostRow: pure presentational component for one host. Parent keeps the state; this just renders
// and calls the callbacks.
function HostRow({
  host, testing, onTest, onRemove,
}: { host: Host; testing: boolean; onTest: () => void; onRemove: () => void }) {
  // RENDER: name link to /hosts/{id}, a status pill and a connection badge (local / agent / ssh),
  // then hostname, OS, address, agent version and 'seen X ago'; an error line for failed hosts and
  // an 'awaiting enrolment' line for pending ones; on the right a Test button (spinner while
  // testing), an Open link styled with buttonVariants (a Link inside a Button would be invalid
  // HTML), and a Remove button hidden for the local host.
  // ROOT: a bordered glass card with hover effect.
  return (
    <div className="group rounded-[16px] border border-white/10 bg-[rgba(10,14,22,0.6)] p-4 backdrop-blur-xl transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-brand/40">
      {/* Layout: info on the left (grows with flex-1), buttons on the right (shrink-0). */}
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          {/* Name (links to the detail page), status pill, connection badge. */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/hosts/${host.id}`}
              className="font-heading text-[15px] font-semibold text-foreground underline-offset-4 hover:underline"
            >
              {host.name}
            </Link>
            <StatusPill status={host.status} />
            <ConnectionBadge type={host.connection_type} />
          </div>

          {/* Facts line: hostname, OS, SSH address, agent version, last seen. Each piece */}
          {/* renders only if present (`value && <span>`). */}
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11.5px] text-faint">
            {host.hostname && <span>{host.hostname}</span>}
            {host.os_family && <span>{host.os_family} {host.os_version}</span>}
            {host.address && <span>{host.address}</span>}
            {host.agent_version && <span>agent {host.agent_version}</span>}
            <span>seen {relativeTime(host.last_seen_at)}</span>
          </div>

          {/* Show the last error text only for hosts in the 'error' status. */}
          {host.status === "error" && host.last_error && (
            <p className="mt-2 text-[12.5px] leading-[1.5] text-crit">{host.last_error}</p>
          )}
          {/* Pending hosts get an explanation instead of silence. */}
          {host.status === "pending" && (
            <p className="mt-2 text-[12.5px] leading-[1.5] text-warn">
              Waiting for the agent to run its install command and check in.
            </p>
          )}
        </div>

        {/* Row actions. */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Test connection: spinner while this host is being tested. */}
          <Button variant="outline" size="sm" onClick={onTest} disabled={testing} className="gap-1.5">
            {testing ? <Loader2 className="animate-spin" size={13} /> : <Activity size={13} />}
            Test
          </Button>
          {/* `buttonVariants` rather than a Button wrapping a Link: this Button is built on
              base-ui and has no `asChild`, so nesting an anchor inside it would render a link
              inside a <button> — invalid HTML, and keyboard activation stops working. */}
          <Link href={`/hosts/${host.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            Open
          </Link>
          {/* WHY the Remove button is hidden for the 'local' host (cross-Q): the built-in */}
          {/* 'this server' host must always exist; only agent/SSH hosts can be removed. */}
          {/* aria-label gives the icon-only button an accessible name. */}
          {host.connection_type !== "local" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onRemove}
              aria-label={`Remove ${host.name}`}
              className="text-faint hover:text-crit"
            >
              <Trash2 size={14} />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// CollectorChip: shows whether background collection is healthy.
// CollectorChip: tiny status pill for the background collector thread (is it running and error-
// free?).
function CollectorChip({ collector }: { collector: CollectorStatus }) {
  // Healthy means it is running and has no last error.
  const healthy = collector.running && !collector.last_error;
  // RENDER: a pill with a green or red dot and a text label chosen by a nested ternary: healthy ->
  // 'Collecting every Ns', enabled but not healthy -> 'Collector stopped', otherwise 'Collector
  // disabled'. The title (tooltip) shows the last error or the cycle count.
  return (
    // `title` is the hover tooltip: the last error if there is one, otherwise the interval and
    // cycle count.
    <span
      className="ml-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[11px] text-muted-foreground"
      title={
        collector.last_error ??
        `Collecting every ${collector.interval_seconds}s · ${collector.cycles} cycles`
      }
    >
      {/* Coloured dot (green/red) + a label chosen by the nested ternary. */}
      <span className={`size-1.5 rounded-full ${healthy ? "bg-ok" : "bg-crit"}`} aria-hidden />
      {healthy
        ? `Collecting every ${collector.interval_seconds}s`
        : collector.enabled
          ? "Collector stopped"
          : "Collector disabled"}
    </span>
  );
}

// EmptyState: shown when the org has no hosts, with a call to action.
// EmptyState: first-run screen with a call to action.
function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="rounded-[20px] border border-dashed border-white/12 bg-white/[0.02] px-6 py-14 text-center">
      {/* Icon, heading, explanation and a primary button that opens the dialog. */}
      <Server size={26} className="mx-auto text-faint" />
      <h2 className="mt-4 font-heading text-[17px] font-semibold">No servers connected yet</h2>
      <p className="mx-auto mt-2 max-w-[46ch] text-[13.5px] leading-[1.6] text-muted-foreground">
        Connect one and the agents can start checking it. Installing the agent takes a single
        command and needs no inbound firewall rule.
      </p>
      <Button onClick={onAdd} className="mt-5 gap-1.5 bg-grad text-[#0c0f14] hover:brightness-110">
        <Plus size={15} />
        Connect a server
      </Button>
    </div>
  );
}

// CentredSpinner: a centred loading icon used while loading or while the guard decides.
// CentredSpinner: reused for 'loading data' and 'waiting for the auth guard'.
function CentredSpinner() {
  return (
    <div className="grid place-items-center py-20">
      <Loader2 className="animate-spin text-brand" size={22} />
    </div>
  );
}
