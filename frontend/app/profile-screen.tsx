"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccountError, type Account, type AccountsClient } from "../lib/accounts";
import { PROFILE_FIELDS, PROFILE_LIMITS, profileChanges, profileValidation, safeProfileUrl, type ApplicantProfile, type ProfileField, type ProfileFields } from "../lib/profile";

type Props = { account: Account; client: AccountsClient; onBack: () => void; onSessionLost: () => void; onSignOut: () => void };
type State = { kind: "loading" } | { kind: "load-error" } | { kind: "view"; profile: ApplicantProfile } | { kind: "edit"; profile: ApplicantProfile; draft: ProfileFields };
const labels: Record<ProfileField, string> = { headline: "Headline", location: "Location", about: "About you", portfolio_url: "Portfolio URL", github_url: "GitHub URL" };
const hints: Record<ProfileField, string> = { headline: "A career headline in your own words.", location: "The location you choose to share here.", about: "Introduce yourself in your own words. Paragraphs are preserved.", portfolio_url: "An absolute HTTP or HTTPS link, without login credentials.", github_url: "An HTTPS link on github.com or www.github.com, without login credentials." };

// An identity change unmounts all previous profile data, drafts and pending handlers.
export default function ProfileScreen(props: Props) {
  return <OwnedProfile key={props.account.id} {...props} />;
}

function OwnedProfile({ account, client, onBack, onSessionLost, onSignOut }: Props) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const current = useRef<State>(state);
  const [error, setError] = useState<AccountError | null>(null);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const mounted = useRef(false);
  const generation = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);
  const setPhase = useCallback((next: State) => { current.current = next; setState(next); }, []);
  const loseSession = useCallback(() => { setPhase({ kind: "loading" }); setError(null); setNotice(""); onSessionLost(); }, [onSessionLost, setPhase]);
  const load = useCallback(async (request: number) => {
    try {
      const profile = await client.getProfile(account.id);
      if (!mounted.current || generation.current !== request) return;
      if (profile.user_id !== account.id) { loseSession(); return; }
      setPhase({ kind: "view", profile });
    } catch (cause) {
      if (!mounted.current || generation.current !== request) return;
      const failure = asError(cause);
      if (privateSessionLost(failure)) { loseSession(); return; }
      setPhase({ kind: "load-error" }); setError(failure);
    }
  }, [account.id, client, loseSession, setPhase]);
  useEffect(() => {
    mounted.current = true;
    void load(++generation.current);
    return () => { mounted.current = false; };
  }, [load]);
  const reload = useCallback(() => {
    const request = ++generation.current;
    setPhase({ kind: "loading" }); setError(null); setNotice("");
    void load(request);
  }, [load, setPhase]);
  useEffect(() => {
    const recheck = () => { if (current.current.kind === "view" && !writing.current) reload(); };
    const visible = () => { if (document.visibilityState === "visible") recheck(); };
    window.addEventListener("focus", recheck); window.addEventListener("pageshow", recheck); document.addEventListener("visibilitychange", visible);
    return () => { window.removeEventListener("focus", recheck); window.removeEventListener("pageshow", recheck); document.removeEventListener("visibilitychange", visible); };
  }, [reload]);
  useLayoutEffect(() => { heading.current?.focus(); }, [state.kind]);
  useEffect(() => { if (error) errorSummary.current?.focus(); }, [error]);

  function edit() {
    const selected = current.current;
    if (selected.kind !== "view") return;
    setError(null); setNotice("");
    setPhase({ kind: "edit", profile: selected.profile, draft: Object.fromEntries(PROFILE_FIELDS.map(name => [name, selected.profile[name]])) as ProfileFields });
  }
  function change(name: ProfileField, value: string) {
    const selected = current.current;
    if (selected.kind === "edit" && !writing.current) setPhase({ ...selected, draft: { ...selected.draft, [name]: value } });
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = current.current;
    if (writing.current || selected.kind !== "edit") return;
    setError(null); setNotice("");
    const fields = profileValidation(selected.draft);
    if (Object.keys(fields).length) { setError(new AccountError("Please check the highlighted fields.", 400, fields)); return; }
    const patch = profileChanges(selected.profile, selected.draft);
    if (!Object.keys(patch).length) { setNotice("No changes to save."); return; }
    const request = ++generation.current;
    writing.current = true; setSaving(true);
    try {
      const profile = await client.updateProfile(account.id, patch);
      if (!mounted.current || generation.current !== request) return;
      if (profile.user_id !== account.id) { loseSession(); return; }
      setPhase({ kind: "view", profile }); setNotice("Your private profile was saved.");
    } catch (cause) {
      if (!mounted.current || generation.current !== request) return;
      const failure = asError(cause);
      if (privateSessionLost(failure)) { loseSession(); return; }
      // Retain the complete controlled draft on validation, network and CSRF failures.
      setError(failure);
    } finally {
      if (mounted.current && generation.current === request) { writing.current = false; setSaving(false); }
    }
  }

  const dirty = state.kind === "edit" && Object.keys(profileChanges(state.profile, state.draft)).length > 0;
  return <div className="profile-screen" aria-busy={saving || state.kind === "loading"}>
    <h3 ref={heading} tabIndex={-1}>{state.kind === "edit" ? "Edit your profile" : "Profile details"}</h3>
    {(state.kind === "view" || state.kind === "edit") && <p className="card-copy profile-identity">Signed in as <strong>{account.email}</strong>. This profile is private to you.</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
    {error && <div className="error-summary" ref={errorSummary} tabIndex={-1} role="alert">{error.message}</div>}
    {state.kind === "loading" ? <p className="loading" role="status">Loading your private profile…</p> : state.kind === "load-error" ? <button className="primary" onClick={reload}>Retry profile</button> : state.kind === "view" ? <>
      {PROFILE_FIELDS.every(name => !state.profile[name]) && <p className="card-copy">Your profile is blank. All five fields are optional.</p>}
      <dl className="account-details profile-details">{PROFILE_FIELDS.map(name => <div key={name}><dt>{labels[name]}</dt><dd className={name === "about" ? "profile-about" : undefined}>{state.profile[name] ? <ProfileValue name={name} value={state.profile[name]} /> : "Not added"}</dd></div>)}</dl>
      <p className="field-hint">{state.profile.updated_at ? <>Last saved: <time dateTime={state.profile.updated_at}>{new Date(state.profile.updated_at).toLocaleString()}</time></> : "Not saved yet."}</p>
      <button className="primary" onClick={edit}>Edit profile</button>
      <button className="text-button refresh" onClick={reload}>Refresh profile</button>
    </> : <form onSubmit={event => void save(event)} className="profile-editor" autoComplete="off">
      <p className="card-copy">All fields are optional. Leave a field blank to clear it when you save.</p>
      {PROFILE_FIELDS.map(name => {
        const descriptions = [`profile-${name}-hint`, error?.fields[name]?.length ? `profile-${name}-errors` : ""].filter(Boolean).join(" ");
        const common = { id: `profile-${name}`, name, value: state.draft[name], maxLength: PROFILE_LIMITS[name], disabled: saving, "aria-describedby": descriptions, "aria-invalid": error?.fields[name]?.length ? true as const : undefined, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(name, event.target.value) };
        return <div className="field" key={name}><label htmlFor={common.id}>{labels[name]} <span className="optional">(optional)</span></label>{name === "about" ? <textarea {...common} rows={6} /> : <input {...common} type={name.endsWith("_url") ? "url" : "text"} />}
          <p className="field-hint" id={`profile-${name}-hint`}>{hints[name]} Up to {PROFILE_LIMITS[name].toLocaleString("en-US")} characters.</p>
          {!!error?.fields[name]?.length && <p className="field-error" id={`profile-${name}-errors`}>{error.fields[name].join(" ")}</p>}</div>;
      })}
      <button className="primary" type="submit" disabled={saving || !dirty}>{saving ? "Saving profile…" : "Save profile"}</button>
      <button className="text-button refresh" type="button" disabled={saving} onClick={reload}>Cancel edits</button>
    </form>}
    <div className="profile-navigation"><button className="text-button" onClick={onBack}>Back to account</button><button className="text-button" onClick={onSignOut}>Sign out</button></div>
  </div>;
}

function ProfileValue({ name, value }: { name: ProfileField; value: string }) {
  const url = name === "portfolio_url" || name === "github_url" ? safeProfileUrl(value, name) : null;
  return url ? <a href={url} target="_blank" rel="noopener noreferrer">{value}</a> : <>{value}</>;
}
function privateSessionLost(error: AccountError) { return error.code === "owner_mismatch" || (error.status === 403 && error.code !== "csrf_failed"); }
function asError(cause: unknown) { return cause instanceof AccountError ? cause : new AccountError("The profile service is unavailable. Please try again."); }
