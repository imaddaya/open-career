"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccountError, AccountsClient, type Account } from "../lib/accounts";

type Mode = "login" | "register";

export default function AccountScreen({ client: suppliedClient }: { client?: AccountsClient }) {
  const [client] = useState(() => suppliedClient ?? new AccountsClient());
  const [account, setAccount] = useState<Account | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AccountError | null>(null);
  const [notice, setNotice] = useState("");
  const [logoutUnconfirmed, setLogoutUnconfirmed] = useState(false);
  const generation = useRef(0);
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);

  const restore = useCallback(async () => {
    const request = ++generation.current;
    setRestoring(true);
    setAccount(null);
    setError(null);
    setRestoreFailed(false);
    try {
      const user = await client.current();
      if (generation.current === request) setAccount(user);
    } catch (cause) {
      if (generation.current === request) {
        setError(asError(cause));
        setRestoreFailed(true);
      }
    } finally {
      if (generation.current === request) setRestoring(false);
    }
  }, [client]);

  useEffect(() => {
    let active = true;
    const request = ++generation.current;
    void client.current().then(user => {
      if (active && generation.current === request) setAccount(user);
    }).catch(cause => {
      if (active && generation.current === request) {
        setError(asError(cause));
        setRestoreFailed(true);
      }
    }).finally(() => {
      if (active && generation.current === request) setRestoring(false);
    });
    return () => { active = false; };
  }, [client]);

  // Recheck after returning to a tab, including a restored browser history page.
  useEffect(() => {
    const recheck = () => { if (!submitting.current && !logoutUnconfirmed) void restore(); };
    const visible = () => { if (document.visibilityState === "visible") recheck(); };
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [restore, logoutUnconfirmed]);

  useEffect(() => { if (error) errorSummary.current?.focus(); }, [error]);
  useLayoutEffect(() => { heading.current?.focus(); }, [mode, account, logoutUnconfirmed]);

  function changeMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email") ?? "");
    const password = String(values.get("password") ?? ""); // Preserve whitespace.
    const request = ++generation.current;
    try {
      if (mode === "register") {
        await client.register({ email, password, first_name: String(values.get("first_name") ?? ""), last_name: String(values.get("last_name") ?? "") });
        if (generation.current !== request) return;
        form.reset();
        setAccount(null);
        setMode("login");
        setNotice("Account created. Sign in with your email and password to continue.");
      } else {
        const user = await client.login({ email, password });
        if (generation.current !== request) return;
        form.reset();
        setAccount(user);
      }
    } catch (cause) {
      if (generation.current === request) setError(asError(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function signOut() {
    if (submitting.current) return;
    submitting.current = true;
    generation.current++;
    setBusy(true);
    setAccount(null);
    setError(null);
    setNotice("");
    setLogoutUnconfirmed(true);
    try {
      await client.logout();
      setLogoutUnconfirmed(false);
      setMode("login");
      setNotice("You have signed out.");
    } catch (cause) {
      setError(asError(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const title = restoring ? "Opening your account" : account ? "Your account" :
    logoutUnconfirmed ? "Confirm sign-out" : restoreFailed ? "Let’s reconnect" :
    mode === "register" ? "Create your account" : "Welcome back";

  return <div className="site-shell">
    <a className="skip-link" href="#account">Skip to account</a>
    <header className="site-header"><Link href="/" className="brand" aria-label="Open Career home"><span className="brand-mark" aria-hidden="true">oc<span>↗</span></span><span>Open Career</span></Link><span className="header-note">A place to begin.</span></header>
    <main id="account" className="account-layout">
      <section className="intro" aria-labelledby="intro-title">
        <p className="eyebrow"><span aria-hidden="true" /> YOUR NEXT CHAPTER</p>
        <h1 id="intro-title">A career that<br />starts with <em>you.</em></h1>
        <p className="intro-copy">Make room for what comes next. Start with a personal Open Career account.</p>
        <div className="path-art" aria-hidden="true"><div className="path-line" /><span className="path-point first" /><span className="path-point second" /><span className="path-point third" /><span className="path-arrow">↗</span><span className="path-caption">ONE STEP AT A TIME</span></div>
        <p className="intro-foot">Your identity. Your next step.</p>
      </section>
      <section className="account-card" aria-labelledby="account-title" aria-busy={busy || restoring}>
        <p className="eyebrow">PERSONAL ACCOUNT</p>
        <h2 id="account-title" ref={heading} tabIndex={-1}>{title}</h2>
        {!restoring && !account && !restoreFailed && !logoutUnconfirmed && <p className="card-copy">{mode === "login" ? "Sign in to your own space." : "A few details to get you started."}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <div className="error-summary" role="alert" tabIndex={-1} ref={errorSummary}>{error.message}</div>}
        {restoring ? <p className="loading" role="status"><span className="loading-dot" />Checking your session…</p> : account ? <>
          <p className="card-copy">You’re signed in. These are your current account details.</p>
          <dl className="account-details">
            <div><dt>Email address</dt><dd>{account.email}</dd></div>
            <div><dt>First name</dt><dd>{account.first_name || "Not provided"}</dd></div>
            <div><dt>Last name</dt><dd>{account.last_name || "Not provided"}</dd></div>
            <div><dt>Account ID</dt><dd>{account.id}</dd></div>
          </dl>
          <div className="verification"><span aria-hidden="true">{account.email_verified ? "✓" : "○"}</span><div><strong>{account.email_verified ? "Email verified" : "Email not verified"}</strong>{!account.email_verified && <p>Email verification is not available yet.</p>}</div></div>
          <button className="primary" onClick={() => void signOut()} disabled={busy}>Sign out <span aria-hidden="true">↗</span></button>
          <button className="text-button refresh" onClick={() => void restore()} disabled={busy}>Refresh account details</button>
        </> : logoutUnconfirmed ? <>
          <p className="card-copy">Your account details are hidden, but the service has not confirmed sign-out. Please retry to end this session.</p>
          <button className="primary" onClick={() => void signOut()} disabled={busy}>{busy ? "Signing out…" : "Retry sign-out"}</button>
        </> : restoreFailed ? <>
          <p className="card-copy">We couldn’t check whether you’re signed in. Reconnect before continuing.</p>
          <button className="primary" onClick={() => void restore()}>Try again</button>
        </> : <>
          <form key={mode} onSubmit={submit}>
            {mode === "register" && <div className="name-fields"><Field name="first_name" label="First name" optional maxLength={150} autoComplete="given-name" errors={error?.fields.first_name} disabled={busy} /><Field name="last_name" label="Last name" optional maxLength={150} autoComplete="family-name" errors={error?.fields.last_name} disabled={busy} /></div>}
            <Field name="email" label="Email address" type="email" maxLength={254} autoComplete="email" placeholder="you@example.com" errors={error?.fields.email} disabled={busy} />
            <Field name="password" label="Password" type="password" maxLength={128} autoComplete={mode === "register" ? "new-password" : "current-password"} errors={error?.fields.password} disabled={busy} hint={mode === "register" ? "Use a strong, unique password. Avoid common words and personal details." : undefined} />
            <button className="primary" type="submit" disabled={busy}>{busy ? (mode === "register" ? "Creating account…" : "Signing in…") : mode === "register" ? "Create account" : "Sign in"}<span aria-hidden="true">↗</span></button>
          </form>
          <p className="switch-mode">{mode === "login" ? "New to Open Career?" : "Already have an account?"} <button className="text-button" onClick={() => changeMode(mode === "login" ? "register" : "login")} disabled={busy}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
          {mode === "register" && <p className="fine-print">After creating your account, you’ll sign in separately. Registration does not verify your email address.</p>}
        </>}
        <div className="card-footer"><span aria-hidden="true">◇</span> Your personal account stays yours.</div>
      </section>
    </main>
    <footer className="site-footer"><span>Open Career</span><span>Built around your next step.</span></footer>
  </div>;
}

function asError(cause: unknown): AccountError {
  return cause instanceof AccountError ? cause : new AccountError("Something went wrong. Please try again.");
}

function Field({ name, label, optional, errors, hint, ...props }: {
  name: string; label: string; optional?: boolean; errors?: string[]; hint?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const descriptions = [hint ? `${name}-hint` : "", errors?.length ? `${name}-errors` : ""].filter(Boolean).join(" ") || undefined;
  return <div className="field"><label htmlFor={name}>{label}{optional && <span className="optional"> (optional)</span>}</label>
    <input id={name} name={name} required={!optional} aria-invalid={errors?.length ? true : undefined} aria-describedby={descriptions} {...props} />
    {hint && <p className="field-hint" id={`${name}-hint`}>{hint}</p>}
    {!!errors?.length && <p className="field-error" id={`${name}-errors`}>{errors.join(" ")}</p>}
  </div>;
}
