"use client";

import Link from "next/link";
import ProfileScreen from "./profile-screen";
import CvScreen from "./cv-screen";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccountError, AccountsClient, type Account, type Verification } from "../lib/accounts";

type Mode = "login" | "register";
type View = { kind: "restoring" | "restore-error" | "logout" | "recovery-request" } |
  { kind: "credentials"; mode: Mode } | { kind: "account" | "profile" | "cv"; user: Account } |
  { kind: "setting"; enabled: boolean } |
  { kind: "challenge"; verification: Verification; enabled?: boolean; blocked?: boolean };
type Outcome = { next: View; notice?: string };

export default function AccountScreen({ client: suppliedClient }: { client?: AccountsClient }) {
  const [client] = useState(() => suppliedClient ?? new AccountsClient());
  const [view, setView] = useState<View>({ kind: "restoring" });
  const currentView = useRef<View>(view);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const generation = useRef(0);
  const [error, setError] = useState<AccountError | null>(null);
  const [notice, setNotice] = useState("");
  const [retryUntil, setRetryUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const heading = useRef<HTMLHeadingElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);
  const challengeForm = useRef<HTMLFormElement>(null);
  const show = useCallback((next: View) => { currentView.current = next; setView(next); }, []);

  const restore = useCallback(async () => {
    // Never let focus/history events reveal another session during an unfinished code flow.
    if (submitting.current || ["challenge", "setting", "logout", "recovery-request", "profile", "cv"].includes(currentView.current.kind)) return;
    const request = ++generation.current;
    show({ kind: "restoring" });
    setError(null);
    try {
      const user = await client.current();
      if (request === generation.current) show(user ? { kind: "account", user } : { kind: "credentials", mode: "login" });
    } catch (cause) {
      if (request === generation.current) { setError(asError(cause)); show({ kind: "restore-error" }); }
    }
  }, [client, show]);

  useEffect(() => {
    let active = true;
    const request = ++generation.current;
    void client.current().then(user => {
      if (active && request === generation.current) show(user ? { kind: "account", user } : { kind: "credentials", mode: "login" });
    }).catch(cause => {
      if (active && request === generation.current) { setError(asError(cause)); show({ kind: "restore-error" }); }
    });
    return () => { active = false; };
  }, [client, show]);

  useEffect(() => {
    const recheck = () => { void restore(); };
    const visible = () => { if (document.visibilityState === "visible") recheck(); };
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [restore]);
  useEffect(() => {
    if (view.kind !== "challenge" && retryUntil <= Date.now()) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [view.kind, retryUntil]);
  const focusKey = view.kind === "credentials" ? view.mode : view.kind === "challenge" ? view.verification.id : view.kind;
  useLayoutEffect(() => { heading.current?.focus(); }, [focusKey]);
  useEffect(() => { if (error) errorSummary.current?.focus(); }, [error]);

  const retrySeconds = seconds(retryUntil, now);
  async function run(task: () => Promise<Outcome>, allowDuringCooldown = false) {
    if (submitting.current || (!allowDuringCooldown && Date.now() < retryUntil)) return;
    submitting.current = true;
    const request = ++generation.current;
    setBusy(true); setError(null); setNotice("");
    try {
      const outcome = await task();
      if (request !== generation.current) return;
      show(outcome.next);
      setNotice(outcome.notice ?? "");
    } catch (cause) {
      if (request !== generation.current) return;
      const failure = asError(cause);
      setError(failure);
      if (failure.status === 429) setRetryUntil(Date.now() + failure.retryAfter * 1000);
      if (["code_expired", "code_locked"].includes(failure.code ?? "") && currentView.current.kind === "challenge") {
        show({ ...currentView.current, blocked: true });
      }
    } finally {
      submitting.current = false;
      setBusy(false); setNow(Date.now());
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || Date.now() < retryUntil) return;
    const state = currentView.current;
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") ?? ""); // Never trim passwords.
    const code = String(values.get("code") ?? "");
    // Clear secrets immediately, including failed/limited/delivery-error requests.
    clearSecrets(event.currentTarget);
    if (state.kind === "credentials") {
      if (state.mode === "register" && !validNewPasswordLength(password)) {
        setError(new AccountError("Please check the highlighted fields.", 400, { password: ["Use 15–128 characters for your signup password."] }));
        return;
      }
      const email = String(values.get("email") ?? "");
      void run(async () => {
        if (state.mode === "register") {
          const verification = await client.register({ email, password, first_name: String(values.get("first_name") ?? ""), last_name: String(values.get("last_name") ?? "") });
          return { next: { kind: "challenge", verification } };
        }
        const result = await client.login({ email, password });
        return { next: result.kind === "authenticated" ? { kind: "account", user: result.user } : { kind: "challenge", verification: result.verification } };
      });
    } else if (state.kind === "challenge" && !state.blocked) {
      if (state.verification.purpose === "password_reset") {
        if (password !== String(values.get("password_confirmation") ?? "")) {
          setError(new AccountError("Please check the highlighted fields.", 400, { password_confirmation: ["The new passwords must match exactly."] }));
          return;
        }
        if (!validNewPasswordLength(password)) {
          setError(new AccountError("Please check the highlighted fields.", 400, { password: ["Use 15–128 characters for your new password."] }));
          return;
        }
        void run(async () => {
          const result = await client.resetPassword(state.verification, code, password);
          return { next: { kind: "credentials", mode: "login" }, notice: result.notification_sent ?
            "Your password was reset. Sign in with your new password." :
            "Your password was reset. The confirmation email could not be sent. Sign in with your new password." };
        });
        return;
      }
      void run(async () => {
        const result = await client.verify(state.verification, code);
        return result.purpose === "signup" ? {
          next: { kind: "credentials", mode: "login" }, notice: "Email confirmed. Sign in with your email and password to continue.",
        } : { next: { kind: "account", user: result.user }, notice: result.purpose === "login_setting" ? "Your login email-code preference has been updated." : "" };
      });
    } else if (state.kind === "setting") {
      void run(async () => ({ next: { kind: "challenge", verification: await client.changeLoginCode(password, state.enabled), enabled: state.enabled } }));
    } else if (state.kind === "recovery-request") {
      void run(async () => ({ next: { kind: "challenge", verification: await client.forgotPassword(String(values.get("email") ?? "")) } }));
    }
  }

  function resend() {
    const state = currentView.current;
    if (submitting.current || Date.now() < retryUntil || state.kind !== "challenge" || Date.now() < Date.parse(state.verification.resend_after)) return;
    clearSecrets(challengeForm.current);
    void run(async () => ({
      next: { ...state, verification: await client.resend(state.verification), blocked: false },
      notice: "A replacement code was requested. Use the newest email; the previous code no longer works.",
    }));
  }
  function cancel() {
    if (submitting.current) return;
    const state = currentView.current;
    generation.current++;
    setError(null); setNotice("");
    const setting = state.kind === "setting" || (state.kind === "challenge" && state.verification.purpose === "login_setting");
    show({ kind: "credentials", mode: "login" });
    if (setting) void restore();
  }
  function signOut() {
    if (submitting.current) return;
    show({ kind: "logout" });
    void run(async () => { await client.logout(); return { next: { kind: "credentials", mode: "login" }, notice: "You have signed out." }; }, true);
  }
  function changeMode(mode: Mode) {
    generation.current++;
    setError(null); setNotice("");
    show({ kind: "credentials", mode });
  }
  function openRecovery() {
    generation.current++;
    setError(null); setNotice("");
    show({ kind: "recovery-request" });
  }
  const profileSessionLost = useCallback(() => {
    generation.current++;
    setError(null); setNotice("Your session changed or expired. Sign in again to continue.");
    show({ kind: "credentials", mode: "login" });
  }, [show]);
  const returnFromProfile = useCallback(() => {
    generation.current++;
    setError(null); setNotice(""); show({ kind: "credentials", mode: "login" });
    void restore();
  }, [restore, show]);

  const challenge = view.kind === "challenge" ? view.verification : null;
  const title = view.kind === "restoring" ? "Opening your account" : view.kind === "account" ? "Your account" : view.kind === "profile" ? "Private applicant profile" : view.kind === "cv" ? "Private CV" :
    view.kind === "restore-error" ? "Let’s reconnect" : view.kind === "logout" ? "Confirm sign-out" :
    view.kind === "recovery-request" ? "Forgot your password?" : view.kind === "setting" ? "Change login protection" : challenge ? challenge.purpose === "signup" ? "Confirm your email" :
      challenge.purpose === "password_reset" ? "Reset your password" :
      challenge.purpose === "login" ? "Complete your sign-in" : "Confirm this change" :
    view.kind === "credentials" && view.mode === "register" ? "Create your account" : "Welcome back";
  const disabled = busy || retrySeconds > 0;

  return <div className="site-shell">
    <a className="skip-link" href="#account">Skip to account</a>
    <header className="site-header"><Link href="/" className="brand" aria-label="Open Career home"><span className="brand-mark" aria-hidden="true">oc<span>↗</span></span><span>Open Career</span></Link><span className="header-note">A place to begin.</span></header>
    <main id="account" className="account-layout">
      <section className="intro" aria-labelledby="intro-title"><p className="eyebrow"><span aria-hidden="true" /> YOUR NEXT CHAPTER</p><h1 id="intro-title">A career that<br />starts with <em>you.</em></h1><p className="intro-copy">Make room for what comes next. Start with a personal Open Career account.</p><div className="path-art" aria-hidden="true"><div className="path-line" /><span className="path-point first" /><span className="path-point second" /><span className="path-point third" /><span className="path-arrow">↗</span><span className="path-caption">ONE STEP AT A TIME</span></div><p className="intro-foot">Your identity. Your next step.</p></section>
      <section className="account-card" aria-labelledby="account-title" aria-busy={busy || view.kind === "restoring"}>
        <p className="eyebrow">PERSONAL ACCOUNT</p><h2 id="account-title" ref={heading} tabIndex={-1}>{title}</h2>
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <div className="error-summary" role="alert" tabIndex={-1} ref={errorSummary}>{error.message}{view.kind === "challenge" && view.blocked && <p>Request a new code, or cancel and start again.</p>}{error.code === "email_unavailable" && challenge && <p>Your current code remains selected until a replacement is confirmed.</p>}</div>}
        {retrySeconds > 0 && <p className="field-hint" role="timer" aria-live="off">Limited request: retry in {retrySeconds}s.</p>}
        {view.kind === "cv" ? <CvScreen account={view.user} client={client} onBack={returnFromProfile} onSessionLost={profileSessionLost} onSignOut={signOut} /> : view.kind === "profile" ? <ProfileScreen account={view.user} client={client} onBack={returnFromProfile} onSessionLost={profileSessionLost} onSignOut={signOut} /> : view.kind === "restoring" ? <p className="loading" role="status"><span className="loading-dot" />Checking your session…</p> : view.kind === "account" ? <>
          <p className="card-copy">You’re signed in. These are your current account details.</p>
          <dl className="account-details"><div><dt>Email address</dt><dd>{view.user.email}</dd></div><div><dt>First name</dt><dd>{view.user.first_name || "Not provided"}</dd></div><div><dt>Last name</dt><dd>{view.user.last_name || "Not provided"}</dd></div><div><dt>Account ID</dt><dd>{view.user.id}</dd></div></dl>
          <div className="verification"><span aria-hidden="true">{view.user.email_verified ? "✓" : "○"}</span><div><strong>{view.user.email_verified ? "Email verified" : "Email not verified"}</strong>{!view.user.email_verified && <p>Sign in again to confirm your email.</p>}</div></div>
          <button className="primary profile-entry" disabled={busy || !view.user.email_verified} onClick={() => { generation.current++; setError(null); setNotice(""); show({ kind: "profile", user: view.user }); }}>View private applicant profile</button>
          <button className="primary profile-entry" disabled={busy || !view.user.email_verified} onClick={() => { generation.current++; setError(null); setNotice(""); show({ kind: "cv", user: view.user }); }}>Manage private CV</button>
          <Link className="text-button" href="/jobs">Browse jobs &amp; track applications</Link><section className="security-setting" aria-labelledby="security-title"><h3 id="security-title">Login email codes</h3><p>{view.user.login_email_code_enabled ? "Enabled. An emailed code is required after your password." : "Disabled. Your verified account signs in with your password."}</p><button className="text-button" disabled={disabled || !view.user.email_verified} onClick={() => { setError(null); setNotice(""); show({ kind: "setting", enabled: !view.user.login_email_code_enabled }); }}>{view.user.login_email_code_enabled ? "Disable login email codes" : "Enable login email codes"}</button></section>
          <button className="primary" onClick={signOut} disabled={busy}>Sign out <span aria-hidden="true">↗</span></button><button className="text-button refresh" onClick={() => void restore()} disabled={busy}>Refresh account details</button>
        </> : view.kind === "credentials" ? <>
          <p className="card-copy">{view.mode === "login" ? "Sign in to your own space." : "Confirm your email before your account is created."}</p>
          <form key={view.mode} onSubmit={submit}>
            {view.mode === "register" && <div className="name-fields"><Field name="first_name" label="First name" optional maxLength={150} autoComplete="given-name" errors={error?.fields.first_name} disabled={busy} /><Field name="last_name" label="Last name" optional maxLength={150} autoComplete="family-name" errors={error?.fields.last_name} disabled={busy} /></div>}
            <Field name="email" label="Email address" type="email" maxLength={254} autoComplete="email" placeholder="you@example.com" errors={error?.fields.email} disabled={busy} />
            <Field name="password" label="Password" type="password" minLength={view.mode === "register" ? 15 : undefined} maxLength={128} autoComplete={view.mode === "register" ? "new-password" : "current-password"} errors={error?.fields.password} disabled={busy} hint={view.mode === "register" ? <PasswordRequirements /> : undefined} />
            <button className="primary" type="submit" disabled={disabled}>{busy ? "Please wait…" : view.mode === "register" ? "Request signup code" : "Sign in"}<span aria-hidden="true">↗</span></button>
          </form>
          <p className="switch-mode">{view.mode === "login" ? "New to Open Career?" : "Already have an account?"} <button className="text-button" onClick={() => changeMode(view.mode === "login" ? "register" : "login")} disabled={busy}>{view.mode === "login" ? "Create an account" : "Sign in"}</button></p>
          {view.mode === "login" && <button className="text-button refresh" disabled={busy} onClick={openRecovery}>Forgot password?</button>}
          {view.mode === "register" && <p className="fine-print">Signup codes last 30 minutes. After confirmation, sign in separately. Login email codes are enabled by default.</p>}
        </> : view.kind === "challenge" ? <>
          <p className="card-copy">{challenge?.purpose === "signup" ? "If this address can be registered, check your email. Already registered? Cancel and sign in." : challenge?.purpose === "password_reset" ? "If an active account exists, check your email for a reset code." : "Check your email for the six-digit code."} <strong className="challenge-email">{view.verification.email}</strong></p>
          {view.verification.purpose === "login_setting" && <p className="card-copy">Confirm {view.enabled ? "enabling" : "disabling"} login email codes. Your preference stays unchanged until confirmation.</p>}
          <p className="code-clock" role="timer" aria-live="off">Time remaining (device estimate): {formatTime(seconds(Date.parse(view.verification.expires_at), now))}</p>
          <p className="fine-print">The server decides whether a code is valid. If it expires, request a replacement. Reloading loses this code screen; start again.</p>
          <form key={view.verification.id} ref={challengeForm} onSubmit={submit}><Field name="code" label="Email code" type="text" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code" errors={error?.fields.code} disabled={busy || view.blocked} hint="Enter all six digits, including any leading zero." />
            {view.verification.purpose === "password_reset" && <><Field name="password" label="New password" type="password" minLength={15} maxLength={128} autoComplete="new-password" errors={error?.fields.password} disabled={busy || view.blocked} hint={<PasswordRequirements reset />} /><Field name="password_confirmation" label="Confirm new password" type="password" maxLength={128} autoComplete="new-password" errors={error?.fields.password_confirmation} disabled={busy || view.blocked} hint="Enter the same new password again, including any spaces." /></>}
            <button className="primary" type="submit" disabled={disabled || view.blocked}>{busy ? "Please wait…" : view.verification.purpose === "password_reset" ? "Reset password" : "Confirm code"}</button></form>
          <button className="text-button refresh" onClick={resend} disabled={disabled || seconds(Date.parse(view.verification.resend_after), now) > 0}>{seconds(Math.max(Date.parse(view.verification.resend_after), retryUntil), now) > 0 ? `Resend available in ${seconds(Math.max(Date.parse(view.verification.resend_after), retryUntil), now)}s` : "Resend code"}</button>
          <button className="text-button refresh" disabled={busy} onClick={cancel}>{view.verification.purpose === "login_setting" ? "Cancel change" : "Cancel and return to sign in"}</button>
        </> : view.kind === "recovery-request" ? <>
          <p className="card-copy">If an active account exists, check your email for a reset code.</p><form onSubmit={submit}><Field name="email" label="Email address" type="email" maxLength={254} autoComplete="email" errors={error?.fields.email} disabled={busy} /><button className="primary" type="submit" disabled={disabled}>{busy ? "Please wait…" : "Request reset code"}</button></form><button className="text-button refresh" disabled={busy} onClick={cancel}>Cancel and return to sign in</button>
        </> : view.kind === "setting" ? <>
          <p className="card-copy">To {view.enabled ? "enable" : "disable"} login email codes, enter your current password. Then confirm the change with an emailed code.</p><form onSubmit={submit}><Field name="password" label="Current password" type="password" maxLength={128} autoComplete="current-password" errors={error?.fields.password} disabled={busy} /><button className="primary" type="submit" disabled={disabled}>{busy ? "Please wait…" : "Request confirmation code"}</button></form><button className="text-button refresh" disabled={busy} onClick={cancel}>Cancel change</button>
        </> : view.kind === "logout" ? <><p className="card-copy">Your account details are hidden. Retry if the service has not confirmed sign-out.</p><button className="primary" onClick={signOut} disabled={busy}>{busy ? "Signing out…" : "Retry sign-out"}</button></> : <><p className="card-copy">We couldn’t check whether you’re signed in. Reconnect before continuing.</p><button className="primary" onClick={() => void restore()}>Try again</button></>}
        <div className="card-footer"><span aria-hidden="true">◇</span> Your personal account stays yours.</div>
      </section>
    </main><footer className="site-footer"><span>Open Career</span><span>Built around your next step.</span></footer>
  </div>;
}

function seconds(until: number, now: number) { return Math.max(0, Math.ceil((until - now) / 1000)); }
function validNewPasswordLength(password: string) { const length = Array.from(password).length; return length >= 15 && length <= 128; }
function clearSecrets(form: HTMLFormElement | null) {
  form?.querySelectorAll<HTMLInputElement>('input[type="password"], input[name="code"]').forEach(input => { input.value = ""; });
}
function PasswordRequirements({ reset = false }: { reset?: boolean }) {
  return <><span>{reset ? "New password requirements:" : "Signup password requirements:"}</span><ul className="password-rules"><li>Use 15–128 characters.</li><li>Spaces and passphrases are allowed. No required mix of uppercase letters, numbers, or symbols.</li><li>Must not be common, all numbers, or similar to your name or email. These checks run when you submit.</li>{reset && <li>Choose a password different from your current password.</li>}</ul></>;
}
function formatTime(value: number) { return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`; }
function asError(cause: unknown): AccountError { return cause instanceof AccountError ? cause : new AccountError("Something went wrong. Please try again."); }
function Field({ name, label, optional, errors, hint, ...props }: { name: string; label: string; optional?: boolean; errors?: string[]; hint?: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  const descriptions = [hint ? `${name}-hint` : "", errors?.length ? `${name}-errors` : ""].filter(Boolean).join(" ") || undefined;
  return <div className="field"><label htmlFor={name}>{label}{optional && <span className="optional"> (optional)</span>}</label><input id={name} name={name} required={!optional} aria-invalid={errors?.length ? true : undefined} aria-describedby={descriptions} {...props} />{hint && <div className="field-hint" id={`${name}-hint`}>{hint}</div>}{!!errors?.length && <p className="field-error" id={`${name}-errors`}>{errors.join(" ")}</p>}</div>;
}
