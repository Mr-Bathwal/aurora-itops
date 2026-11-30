// =====================================================================================
// FILE: app/login/page.tsx  -  SIGN IN / CREATE ACCOUNT (one page, two modes)  [Client Component]
// =====================================================================================
// KEYWORDS: controlled inputs (value + onChange), a mode state ('login' | 'signup'), form onSubmit
// + preventDefault,
//           async submit with try/catch, `busy` flag to block double submits, derived `canSubmit`,
// redirect when
//           already signed in (router.replace), FULL page navigation after login
// (window.location.href),
//           autoComplete attributes, role='alert' for errors, conditional rendering.
// GOTCHA FOUND IN THIS FILE: the UI kit's Button (base-ui) does not take part in native form
// submission, so a
// type='submit' button does nothing by itself. The submit handler is therefore wired to BOTH the
// form's onSubmit
// (so the Enter key works) AND the button's onClick.
// 'use client': state and effects.
"use client";

// React hooks.
import { useEffect, useState } from "react";
// useRouter for redirects.
import { useRouter } from "next/navigation";
// framer-motion for the card's entrance animation.
import { motion } from "framer-motion";
// Icons.
import { ArrowRight, Loader2, Lock, Mail, Building2 } from "lucide-react";
// UI kit Button.
import { Button } from "@/components/ui/button";
// UI kit Input.
import { Input } from "@/components/ui/input";
// UI kit Label.
import { Label } from "@/components/ui/label";
// Decorative background image.
import { SkyBackdrop } from "@/components/aurora/sky-backdrop";
// API client and its error class.
import { ControlApiError, control } from "@/lib/control-api";
// useSession: to detect an already signed-in visitor.
import { useSession } from "@/hooks/use-session";

// WHY ONE PAGE FOR BOTH (cross-Q): a separate /signup route would duplicate the whole form;
// toggling `mode` in place is less code and friendlier.
/** Sign in / create an account.
 *
 * One page, two modes. A separate /signup route would duplicate the whole form to change a
 * heading and one field, and the two are close enough that toggling between them in place is
 * both less code and a better experience for anyone who lands on the wrong one.
 */
// LoginPage: the default export for /login.
export default function LoginPage() {
  // Router for the redirect.
  const router = useRouter();
  // Only the session status is needed.
  const { status } = useSession();
  // One page, two modes: login or signup. A string-literal union type.
  // Union type 'login' | 'signup': TypeScript will reject any other string, so the mode can never
  // be invalid.
  const [mode, setMode] = useState<"login" | "signup">("login");
  // Controlled input state: email.
  const [email, setEmail] = useState("");
  // Controlled input state: password.
  const [password, setPassword] = useState("");
  // Controlled input state: organisation name (signup only).
  const [orgName, setOrgName] = useState("");
  // busy: true while the request runs (disables the button, shows a spinner).
  // `busy` doubles as the guard against double-clicks AND the loading UI flag (one piece of state,
  // two jobs).
  const [busy, setBusy] = useState(false);
  // Error text for the red alert.
  const [error, setError] = useState<string | null>(null);

  // Someone already signed in has no business on this page.
  // Someone already signed in has no business on this page.
  // Effect: runs when the session status changes.
  useEffect(() => {
    // If authenticated, send them to /hosts. replace (not push) keeps /login out of the back-button
    // history.
    // WHY replace() not push() (cross-Q): the login page should not stay in the back-button history
    // after signing in.
    if (status === "authenticated") router.replace("/hosts");
  }, [status, router]);

  /** Takes an optional event because it is wired to two things: the form's `onSubmit`, so the
   *  Enter key works from either field, and the button's `onClick`.
   *
   *  Both are needed. The `Button` here is base-ui's, which does not participate in native
   *  form submission — a `type="submit"` inside the form renders correctly, enables
   *  correctly, and then does nothing at all when clicked. Every other page in this codebase
   *  uses `onClick` for exactly that reason; this is the first form, so it is the first place
   *  the gap shows up. */
  // submit: used by the form's onSubmit AND the button's onClick. The event is optional because the
  // button calls it without one.
  // WHY submit has an optional event (cross-Q): it is called from onSubmit (Enter key) and from
  // onClick (button) - base-ui's Button does not trigger native form submit, so both are wired.
  async function submit(e?: React.FormEvent) {
    // preventDefault stops the browser's own form submission (a full page reload).
    e?.preventDefault();
    // Guard against double submission.
    if (busy) return;
    // Show the spinner and disable the button.
    setBusy(true);
    // Clear any old error.
    setError(null);
    // try/catch around the network call.
    try {
      // Signup mode...
      if (mode === "signup") {
        // ...POST /api/auth/signup: creates the org, the admin user, a 'local' host and a session
        // cookie.
        await control.signup(email, password, orgName);
      // Login mode...
      } else {
        // ...POST /api/auth/login: the server sets the HttpOnly session cookie in the response.
        await control.login(email, password);
      }
      // A FULL navigation rather than router.push: every guarded page reads the session on mount,
      // and a client-side transition could render them before the cookie has settled.
      // A full navigation rather than router.push: every guarded page reads the session on
      // mount, and a client-side transition can render them before the cookie has settled.
      window.location.href = "/hosts";
    // Failure: show the backend's message ('Incorrect email or password.') or a generic one.
    } catch (err) {
      setError(err instanceof ControlApiError ? err.message : "Something went wrong.");
      // Re-enable the form.
      setBusy(false);
    }
  }

  // canSubmit: derived on every render (not stored in state). Email must look non-trivial, the
  // password needs 8+ characters when signing up (1+ when logging in), and nothing may be in
  // flight.
  // WHY derived and not useState (cross-Q): canSubmit can always be computed from
  // email/password/mode/busy, so storing it would risk it getting out of sync.
  const canSubmit =
    email.trim().length > 3 &&
    // Signup needs an 8+ character password; login only needs something non-empty (the server
    // checks the real password).
    password.length >= (mode === "signup" ? 8 : 1) &&
    !busy;

  // RENDER: a centred container; a decorative SkyBackdrop behind a glass card; a motion.div fade-
  // in; a heading and subtitle that depend on `mode`; then a <form onSubmit={submit}> with (in
  // signup mode only) an Organisation field, an Email field (type=email, required), a Password
  // field (autoComplete changes between new-password and current-password) with a live 'N more
  // characters needed' hint in signup mode; an error alert (role='alert'); the submit Button
  // (spinner while busy, label depends on mode); and a toggle link that switches mode and clears
  // the error.
  return (
    <div className="flex min-h-[calc(100vh-13rem)] items-center justify-center px-4">
      {/* The card below is glass — translucent fill, `backdrop-blur-2xl` — and was drawn that
          way from the start, so it needs something behind it to be glass *over*. Without this
          it sat on flat black and the blur had nothing to do. Scrimmed hard and centred: the
          form is dead in the middle of the viewport and is the only thing on the page. */}
      <SkyBackdrop
        src="/media/images/hero/constellation-field.webp"
        opacity={0.42}
        scrim="radial-gradient(46% 44% at 50% 46%, rgba(3,5,7,0.88), rgba(3,5,7,0.42) 64%, transparent 100%)"
      />

      {/* motion.div = a framer-motion animated div: starts invisible and 16px lower, */}
      {/* animates to visible / in place over 0.45 s (entrance animation). `ease` is a cubic- */}
      {/* bezier curve. */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
        className="w-full max-w-[420px]"
      >
        {/* Header block: a small 'eyebrow' label, the big heading and a one-line description */}
        {/* - their text switches with `mode`. */}
        <div className="mb-7 text-center">
          <div className="mb-3 font-mono text-[12px] font-medium uppercase tracking-[0.22em] text-brand">
            {mode === "login" ? "Welcome back" : "Get started"}
          </div>
          {/* Gradient headline trick: set a gradient as the background, clip it to the text */}
          {/* with background-clip: text, and make the text fill transparent so the gradient */}
          {/* shows through. (WebKit-prefixed copies are for Safari/Chrome.) */}
          <h1
            className="font-heading font-bold"
            style={{
              fontSize: "var(--text-h3)",
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              backgroundImage: "var(--grad-text)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            {mode === "login" ? "Sign in to Aurora Ops" : "Create your workspace"}
          </h1>
          {/* Sub-heading: different explanation for each mode (ternary on `mode`). */}
          <p className="mt-3 text-[14px] leading-[1.6] text-muted-foreground">
            {mode === "login"
              ? "Your fleet, your run history, and every agent you have deployed."
              : "You will get an organisation, and this machine registered as your first host."}
          </p>
        </div>

        {/* <form onSubmit={submit}>: pressing Enter in any field calls submit(). Styled as */}
        {/* frosted glass: translucent background + backdrop-blur-2xl + soft shadow. */}
        <form
          onSubmit={submit}
          className="rounded-[20px] border border-white/10 bg-[rgba(10,14,22,0.6)] p-6 backdrop-blur-2xl"
          style={{ boxShadow: "0 24px 60px -30px rgba(0,0,0,0.9)" }}
        >
          {/* CONDITIONAL RENDERING with &&: the Organisation field exists only in signup */}
          {/* mode (it is not in the DOM at all in login mode). */}
          {mode === "signup" && (
            <div className="mb-4">
              <Label htmlFor="org" className="mb-1.5 block text-[13px]">Organisation</Label>
              {/* `relative` wrapper so the icon can be absolutely positioned INSIDE the */}
              {/* input's left padding. */}
              <div className="relative">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" size={15} />
                {/* CONTROLLED INPUT: value comes from state, onChange writes back to state */}
                {/* (React is the single source of truth). autoComplete hints let password */}
                {/* managers fill it correctly. */}
                <Input
                  id="org"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Acme IT"
                  className="pl-9"
                  autoComplete="organization"
                />
              </div>
            </div>
          )}

          {/* Email field: type='email' + required give free browser validation; Label */}
          {/* htmlFor/Input id link them for accessibility (clicking the label focuses the */}
          {/* input). */}
          <div className="mb-4">
            <Label htmlFor="email" className="mb-1.5 block text-[13px]">Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" size={15} />
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="pl-9"
                autoComplete="email"
              />
            </div>
          </div>

          {/* Password field: type='password' masks the text; autoComplete is 'new-password' */}
          {/* on signup (offers to generate one) and 'current-password' on login. */}
          <div className="mb-5">
            <Label htmlFor="password" className="mb-1.5 block text-[13px]">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" size={15} />
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signup" ? "At least 8 characters" : "••••••••"}
                className="pl-9"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
              />
            </div>
            {/* Live hint under the password in signup mode: counts how many more characters */}
            {/* are needed (and pluralises 'character(s)'). */}
            {mode === "signup" && password.length > 0 && password.length < 8 && (
              <p className="mt-1.5 text-[12px] text-warn">
                {8 - password.length} more character{8 - password.length === 1 ? "" : "s"} needed.
              </p>
            )}
          </div>

          {/* Error alert: only rendered when `error` is set; role='alert' makes screen */}
          {/* readers announce it immediately. */}
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-[12px] border border-crit/40 bg-crit-soft px-3.5 py-2.5 text-[13px] text-crit"
            >
              {error}
            </div>
          )}

          {/* Submit button: disabled until canSubmit; onClick calls submit() because this */}
          {/* Button does not do native form submission (see submit()). */}
          <Button
            type="submit"
            onClick={() => void submit()}
            disabled={!canSubmit}
            className="w-full gap-1.5 bg-grad text-[#0c0f14] hover:brightness-110 disabled:opacity-50"
          >
            {/* While busy show a spinning Loader2 icon, otherwise the label + arrow icon. */}
            {busy ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <>
                {mode === "login" ? "Sign in" : "Create workspace"}
                <ArrowRight size={15} />
              </>
            )}
          </Button>

          {/* Mode switch link: flips login <-> signup and clears any error. type='button' so */}
          {/* it never submits the form. */}
          <p className="mt-4 text-center text-[13px] text-muted-foreground">
            {mode === "login" ? "No account yet?" : "Already have one?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError(null);
              }}
              className="font-medium text-brand-2 underline-offset-4 hover:underline"
            >
              {mode === "login" ? "Create one" : "Sign in"}
            </button>
          </p>
        </form>
      </motion.div>
    </div>
  );
}
