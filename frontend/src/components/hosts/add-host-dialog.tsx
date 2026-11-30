// =====================================================================================
// FILE: src/components/hosts/add-host-dialog.tsx  -  THE "CONNECT A SERVER" MODAL (two ways to add
// a machine to the fleet)
// =====================================================================================
// KEYWORDS: modal dialog (fixed overlay, role='dialog', aria-modal), state machine `mode` ('choose'
// | 'agent' | 'ssh' | 'enrolled'), controlled inputs, async handlers with busy/error state,
//           one-time enrolment token (only a hash is stored server-side), Clipboard API,
// conditional rendering with &&, small private sub-components (ErrorBox, EnrolmentInstructions).
// THE TWO PATHS: AGENT = we give an install command, the customer's server runs it and dials OUT to
// us (works behind NAT/firewalls, no credentials stored here).
//                SSH   = we dial IN using a username + password/private key that we store
// ENCRYPTED. Needs a network route in.
// PROPS: onClose() closes the dialog; onAdded() tells the parent page to reload its host list.
// 'use client': state, event handlers and the Clipboard API all need the browser.
"use client";

// useState = the only React hook this file needs.
import { useState } from "react";
// lucide-react icons used in the buttons and notices.
import { AlertTriangle, Check, Cloud, Copy, Loader2, Terminal } from "lucide-react";
// Shared UI kit pieces (Button, Input, Label, Textarea) so styling stays consistent.
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
// API client: addAgentHost / addSshHost calls, the error class and the NewAgentHost type (host +
// one-time token + install command).
import { ControlApiError, control, type NewAgentHost } from "@/lib/control-api";

// WHY two real choices and not 'default + fallback' (cross-Q): agent suits anything long-lived or
// behind a firewall; SSH suits a box nobody will install software on, or a quick trial.
/** Connecting a server, both ways.
 *
 * The two paths are presented as a genuine choice rather than a default and a fallback,
 * because they suit different customers: the agent is right for anything long-lived or behind
 * a firewall, SSH is right for a box nobody will install software on or a quick trial.
 *
 * The agent flow ends on a token shown exactly once. That is a real constraint of the backend
 * — only a hash is stored — so the UI has to make copying it feel deliberate rather than
 * incidental, and has to say plainly that it will not be shown again.
 */

// `Mode` = a string-literal union that acts as a tiny STATE MACHINE: choose -> agent -> enrolled,
// or choose -> ssh. TypeScript refuses any other value.
type Mode = "choose" | "agent" | "ssh" | "enrolled";

// Component signature: destructured props with an inline type. Both callbacks come from the hosts
// page.
export function AddHostDialog({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  // Which screen of the dialog is showing.
  const [mode, setMode] = useState<Mode>("choose");
  // busy = a request is in flight (disables buttons, shows a spinner).
  const [busy, setBusy] = useState(false);
  // error = message shown in the red box, or null.
  const [error, setError] = useState<string | null>(null);
  // created = the host returned by the server after an agent host is created (holds the one-time
  // token); null until then.
  const [created, setCreated] = useState<NewAgentHost | null>(null);

  // Form fields. Each is a CONTROLLED input: React state holds the value, onChange writes it back.
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [username, setUsername] = useState("");
  // SSH default port 22 (stored as a number).
  const [port, setPort] = useState(22);
  // How to authenticate over SSH; a two-value union.
  const [authMethod, setAuthMethod] = useState<"password" | "private_key">("password");
  // The SSH secret: a password OR a private key, depending on authMethod.
  const [secret, setSecret] = useState("");

  // createAgentHost: step 1 of the agent flow - create the host row and get the token + install
  // command.
  async function createAgentHost() {
    // Show the spinner / disable the button.
    setBusy(true);
    // Clear any previous error.
    setError(null);
    try {
      // POST /api/hosts/agent with the trimmed name; the response is stored so the next screen can
      // show the command.
      setCreated(await control.addAgentHost(name.trim()));
      // Switch the dialog to the 'enrolled' screen.
      setMode("enrolled");
      // Tell the parent to refresh its list (the new host now exists, status 'pending').
      onAdded();
    // Show the backend's message if it is a ControlApiError, otherwise a generic one.
    } catch (e) {
      setError(e instanceof ControlApiError ? e.message : "Could not create the host.");
    // finally: always re-enable the button, success or failure.
    } finally {
      setBusy(false);
    }
  }

  // createSshHost: add a host that we connect to over SSH.
  async function createSshHost() {
    setBusy(true);
    setError(null);
    try {
      // Send everything in one object. The secret travels over HTTPS and is encrypted at rest by
      // the backend (Fernet); it is never returned by any later read.
      await control.addSshHost({
        name: name.trim(), address: address.trim(), username: username.trim(),
        port, auth_method: authMethod, secret,
      });
      // Success: refresh the parent list...
      onAdded();
      // ...and close the dialog (no extra screen is needed for SSH).
      onClose();
    } catch (e) {
      setError(e instanceof ControlApiError ? e.message : "Could not add the host.");
    } finally {
      setBusy(false);
    }
  }

  // RENDER OVERVIEW: a full-screen dark overlay (`fixed inset-0`, z-50, blurred) that centres a
  // card. The card shows ONE of four screens depending on `mode`: choose, agent (name it), enrolled
  // (install command), ssh (form).
  return (
    // Overlay element: `fixed inset-0` covers the viewport; `grid place-items-center` centres the
    // card.
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      // ACCESSIBILITY: role='dialog' + aria-modal + aria-label tell screen readers this is a modal
      // dialog and what it is called.
      role="dialog"
      aria-modal="true"
      aria-label="Connect a server"
      // WHY `e.target === e.currentTarget` (cross-Q): clicks that land on the dark BACKDROP close
      // the dialog, but clicks bubbling up from inside the card do not (their target is a child
      // element).
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {/* The card itself: scrolls internally if tall (`overflow-y-auto`, max height 88vh), */}
      {/* glass background. */}
      <div
        className="max-h-[88vh] w-full max-w-[560px] overflow-y-auto rounded-[20px] border border-white/12 bg-[rgba(10,14,22,0.96)] p-6 backdrop-blur-2xl"
        style={{ boxShadow: "0 30px 80px -30px rgba(0,0,0,0.95)" }}
      >
        {/* SCREEN 1 - CHOOSE: shown only when mode === 'choose' (conditional rendering with */}
        {/* &&). */}
        {mode === "choose" && (
          <>
            <h2 className="font-heading text-h4 font-semibold">Connect a server</h2>
            <p className="mt-2 text-[13.5px] leading-[1.6] text-muted-foreground">
              Two ways in. Both give the same checks — they differ in who opens the connection.
            </p>
            {/* Two big choice buttons stacked in a grid. */}
            <div className="mt-5 grid gap-3">
              {/* Agent option. type='button' so it never submits a form; onClick switches */}
              {/* the screen. `group` lets children react to hover on the whole card. */}
              <button
                type="button"
                onClick={() => setMode("agent")}
                className="group rounded-[16px] border border-white/10 bg-white/[0.03] p-4 text-left transition-colors hover:border-brand/50 hover:bg-white/[0.06]"
              >
                {/* Title row: icon, name, and a 'Recommended' pill pushed to the right with */}
                {/* ml-auto. */}
                <div className="flex items-center gap-2.5">
                  <Cloud size={17} className="text-brand" />
                  <span className="font-heading text-[15px] font-semibold">Install the agent</span>
                  <span className="ml-auto rounded-full bg-brand-2/12 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-brand-2">
                    Recommended
                  </span>
                </div>
                {/* Explanation: outbound-only connection => works behind NAT/firewalls, no */}
                {/* inbound port, no credentials held by us. */}
                <p className="mt-2 text-[13px] leading-[1.55] text-muted-foreground">
                  One command on the server. It only makes outbound connections, so it works
                  behind NAT and firewalls with no inbound port and no credentials held here.
                </p>
              </button>

              {/* SSH option. */}
              <button
                type="button"
                onClick={() => setMode("ssh")}
                className="group rounded-[16px] border border-white/10 bg-white/[0.03] p-4 text-left transition-colors hover:border-brand/50 hover:bg-white/[0.06]"
              >
                <div className="flex items-center gap-2.5">
                  <Terminal size={17} className="text-brand" />
                  <span className="font-heading text-[15px] font-semibold">Connect over SSH</span>
                </div>
                {/* Explanation: nothing to install, but needs a network route in and python3 */}
                {/* + psutil on the target for full metrics. */}
                <p className="mt-2 text-[13px] leading-[1.55] text-muted-foreground">
                  Nothing to install. We connect out to the host with credentials you store
                  here, encrypted at rest. Needs a network route in, plus python3 and psutil
                  on the target for full metrics.
                </p>
              </button>
            </div>
            {/* Cancel closes the dialog (calls the parent's onClose). */}
            <div className="mt-5 flex justify-end">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
            </div>
          </>
        )}

        {/* SCREEN 2 - AGENT: ask for a display name first. */}
        {mode === "agent" && (
          <>
            <h2 className="font-heading text-h4 font-semibold">Name this server</h2>
            <p className="mt-2 text-[13.5px] text-muted-foreground">
              Something you will recognise in a list at 3am.
            </p>
            {/* Name field: controlled Input with autoFocus (cursor ready as soon as the */}
            {/* screen appears). */}
            <div className="mt-5">
              <Label htmlFor="agent-name" className="mb-1.5 block text-[13px]">Display name</Label>
              <Input
                id="agent-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="prod-db-01"
                autoFocus
              />
            </div>
            {/* Show the red error box only when there is an error. */}
            {error && <ErrorBox message={error} />}
            {/* Footer buttons: Back (returns to 'choose') and the primary action. */}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setMode("choose")}>Back</Button>
              {/* Generate install command: disabled while the name is empty or a request is */}
              {/* running; calls createAgentHost. */}
              <Button
                onClick={createAgentHost}
                disabled={!name.trim() || busy}
                className="gap-1.5 bg-grad text-[#0c0f14] hover:brightness-110"
              >
                {busy ? <Loader2 className="animate-spin" size={15} /> : "Generate install command"}
              </Button>
            </div>
          </>
        )}

        {/* SCREEN 3 - ENROLLED: render the instructions only when the host came back from */}
        {/* the server (`created` is not null). */}
        {mode === "enrolled" && created && (
          <EnrolmentInstructions host={created} onDone={onClose} />
        )}

        {/* SCREEN 4 - SSH: a form with name, address, port, username, auth method and the */}
        {/* secret. */}
        {mode === "ssh" && (
          <>
            <h2 className="font-heading text-h4 font-semibold">SSH connection</h2>
            {/* Vertical stack of fields (grid gap). */}
            <div className="mt-5 grid gap-4">
              <div>
                <Label htmlFor="ssh-name" className="mb-1.5 block text-[13px]">Display name</Label>
                <Input id="ssh-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="web-02" autoFocus />
              </div>
              {/* Address and port share a row: `grid-cols-[1fr_110px]` = flexible address, */}
              {/* fixed 110px port. */}
              <div className="grid grid-cols-[1fr_110px] gap-3">
                <div>
                  <Label htmlFor="ssh-addr" className="mb-1.5 block text-[13px]">Address</Label>
                  <Input id="ssh-addr" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="10.0.1.24" />
                </div>
                <div>
                  <Label htmlFor="ssh-port" className="mb-1.5 block text-[13px]">Port</Label>
                  {/* Port input: `Number(value) || 22` turns text into a number and falls */}
                  {/* back to 22 if it is empty or invalid. */}
                  <Input id="ssh-port" type="number" value={port} onChange={(e) => setPort(Number(e.target.value) || 22)} />
                </div>
              </div>
              {/* Username field: autoComplete='off' so browsers do not fill in the web */}
              {/* login. */}
              <div>
                <Label htmlFor="ssh-user" className="mb-1.5 block text-[13px]">Username</Label>
                <Input id="ssh-user" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="ubuntu" autoComplete="off" />
              </div>
              {/* Authentication toggle: two buttons built with .map over a typed constant */}
              {/* array (`as const` keeps the literals 'password' | 'private_key'). Clicking */}
              {/* also clears `secret` so a typed password can not leak into the key box. */}
              <div>
                <Label className="mb-1.5 block text-[13px]">Authentication</Label>
                <div className="flex gap-2">
                  {(["password", "private_key"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => { setAuthMethod(m); setSecret(""); }}
                      className={`rounded-[8px] border px-3 py-1.5 text-[13px] transition-colors ${
                        authMethod === m
                          ? "border-brand/60 bg-brand/12 text-foreground"
                          : "border-white/10 bg-white/[0.03] text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {m === "password" ? "Password" : "Private key"}
                    </button>
                  ))}
                </div>
              </div>
              {/* Secret field wrapper: label + the input chosen by authMethod + a */}
              {/* reassurance note. */}
              <div>
                <Label htmlFor="ssh-secret" className="mb-1.5 block text-[13px]">
                  {authMethod === "password" ? "Password" : "Private key"}
                </Label>
                {/* TERNARY on the auth method: password -> a masked <Input type='password' */}
                {/* autoComplete='new-password'> (stops the browser auto-filling a saved */}
                {/* login); private key -> a Textarea. */}
                {authMethod === "password" ? (
                  <Input id="ssh-secret" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="new-password" />
                ) : (
                  <Textarea
                    id="ssh-secret"
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    rows={5}
                    placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                    className="font-mono text-[12px]"
                  />
                )}
                {/* Reassurance text: encrypted before storage, never returned by any read, */}
                {/* decrypted only in memory during a connection. */}
                <p className="mt-1.5 text-[12px] text-faint">
                  Encrypted before storage and never returned by any read. Decrypted only in
                  memory, for the duration of a connection.
                </p>
              </div>
            </div>
            {/* Error box + footer buttons. Add host is disabled until every required field */}
            {/* is filled and no request is running. */}
            {error && <ErrorBox message={error} />}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setMode("choose")}>Back</Button>
              <Button
                onClick={createSshHost}
                disabled={!name.trim() || !address.trim() || !username.trim() || !secret || busy}
                className="gap-1.5 bg-grad text-[#0c0f14] hover:brightness-110"
              >
                {busy ? <Loader2 className="animate-spin" size={15} /> : "Add host"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ErrorBox: tiny reusable alert (icon + message). role='alert' makes it announced by screen
// readers.
function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="mt-4 flex gap-2 rounded-[12px] border border-crit/40 bg-crit-soft px-3.5 py-2.5 text-[13px] text-crit">
      <AlertTriangle size={15} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

// EnrolmentInstructions: the last step of the agent flow. Shows the install command and WARNS that
// the token is shown once.
function EnrolmentInstructions({ host, onDone }: { host: NewAgentHost; onDone: () => void }) {
  // copied = briefly true after the copy button is used (to show 'Copied').
  const [copied, setCopied] = useState(false);

  // copy(): write the install command to the system clipboard.
  async function copy() {
    try {
      // navigator.clipboard.writeText returns a Promise (needs HTTPS or localhost and a user
      // gesture).
      await navigator.clipboard.writeText(host.install_command);
      setCopied(true);
      // Reset the 'Copied' label after 2 seconds.
      window.setTimeout(() => setCopied(false), 2000);
    // Clipboard can be blocked (permissions / insecure context) - ignore; the command is selectable
    // on screen anyway.
    } catch {
      /* clipboard blocked; the command is selectable on screen either way */
    }
  }

  return (
    <>
      {/* Heading names the host so the user pastes the command on the right machine. */}
      <h2 className="font-heading text-h4 font-semibold">Run this on {host.name}</h2>
      <p className="mt-2 text-[13.5px] leading-[1.6] text-muted-foreground">
        The agent will enrol itself and appear here as online within a few seconds.
      </p>

      {/* Command box: <code> with overflow-x-auto + whitespace-pre so a long single-line */}
      {/* command scrolls instead of wrapping. */}
      <div className="mt-4 rounded-[12px] border border-white/10 bg-black/50 p-3.5">
        <code className="block overflow-x-auto whitespace-pre font-mono text-[12px] leading-[1.7] text-brand-2">
          {host.install_command}
        </code>
      </div>

      {/* Copy button: icon and label switch between 'Copy command' and 'Copied'. */}
      <Button onClick={copy} className="mt-3 w-full gap-2" variant="outline">
        {copied ? <Check size={15} className="text-ok" /> : <Copy size={15} />}
        {copied ? "Copied" : "Copy command"}
      </Button>

      {/* WARNING box: WHY it is shown once (cross-Q) - the backend stores only a HASH of the */}
      {/* token, so it cannot be shown again; the token is single-use and expires in an hour. */}
      {/* Lost it? Reissue from the host page. */}
      <div className="mt-4 flex gap-2 rounded-[12px] border border-warn/35 bg-warn/8 px-3.5 py-3 text-[12.5px] leading-[1.55] text-warn">
        <AlertTriangle size={15} className="mt-0.5 shrink-0" />
        <span>
          This token is shown once and cannot be retrieved — only a hash of it is stored. It is
          single-use and expires in an hour. If you lose it, reissue a new one from the host.
        </span>
      </div>

      {/* Requirements note: Python 3.9+, psutil and httpx on the server, plus OUTBOUND HTTPS */}
      {/* only (no inbound firewall rule). */}
      <p className="mt-4 text-[12.5px] leading-[1.6] text-faint">
        Requires Python 3.9+ with <code className="font-mono text-muted-foreground">psutil</code> and{" "}
        <code className="font-mono text-muted-foreground">httpx</code>, plus outbound HTTPS to
        this control plane. No inbound firewall rule is needed.
      </p>

      {/* Done closes the dialog. */}
      <div className="mt-5 flex justify-end">
        <Button onClick={onDone} className="bg-grad text-[#0c0f14] hover:brightness-110">Done</Button>
      </div>
    </>
  );
}
