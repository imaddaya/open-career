"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AccountError, type Account, type AccountsClient } from "../lib/accounts";
import { cvFileErrors, type CvFile } from "../lib/cv";

type Props = { account: Account; client: AccountsClient; onBack: () => void; onSessionLost: () => void; onSignOut: () => void };
type State = { phase: "loading" | "ready" | "failed"; cv: CvFile | null; file: File | null; confirm: "replace" | "delete" | null; refresh: boolean };
export default function CvScreen(props: Props) { return <OwnedCv key={props.account.id} {...props} />; }
function OwnedCv({ account, client, onBack, onSessionLost, onSignOut }: Props) {
  const [state, update] = useState<State>({ phase: "loading", cv: null, file: null, confirm: null, refresh: false });
  const current = useRef(state);
  const set = useCallback((next: State) => { current.current = next; update(next); }, []);
  const [error, setError] = useState<AccountError | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const working = useRef(false), mounted = useRef(false), generation = useRef(0);
  const picker = useRef<HTMLInputElement>(null), alert = useRef<HTMLDivElement>(null), confirmation = useRef<HTMLHeadingElement>(null);
  const urls = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const release = useCallback(() => { urls.current.forEach((timer, url) => { clearTimeout(timer); URL.revokeObjectURL(url); }); urls.current.clear(); }, []);
  const lost = useCallback(() => { generation.current++; release(); if (picker.current) picker.current.value = ""; set({ phase: "loading", cv: null, file: null, confirm: null, refresh: false }); setError(null); setNotice(""); onSessionLost(); }, [onSessionLost, release, set]);
  const failure = useCallback((cause: unknown) => {
    const problem = cause instanceof AccountError ? cause : new AccountError("The CV request could not be completed. Please try again.");
    if (problem.code === "owner_mismatch" || (problem.status === 403 && problem.code !== "csrf_failed")) { lost(); return null; }
    setError(problem); return problem;
  }, [lost]);
  const load = useCallback(async () => {
    if (working.current) return;
    const request = ++generation.current;
    set({ ...current.current, phase: "loading", cv: null, confirm: null }); setError(null); setNotice("");
    try {
      const result = await client.getCv(account.id);
      if (!mounted.current || request !== generation.current) return;
      if (result.user_id !== account.id) { lost(); return; }
      set({ ...current.current, phase: "ready", cv: result.cv, refresh: false });
    } catch (cause) {
      if (!mounted.current || request !== generation.current) return;
      if (failure(cause)) set({ ...current.current, phase: "failed", cv: null });
    }
  }, [account.id, client, failure, lost, set]);
  useEffect(() => { mounted.current = true; void load(); const owned = urls.current; return () => { mounted.current = false; owned.forEach((timer, url) => { clearTimeout(timer); URL.revokeObjectURL(url); }); owned.clear(); }; }, [load]);
  useEffect(() => {
    const recheck = () => { const s = current.current; if (s.phase === "ready" && !s.file && !s.confirm && !s.refresh && !working.current) void load(); };
    const visible = () => { if (document.visibilityState === "visible") recheck(); };
    window.addEventListener("focus", recheck); window.addEventListener("pageshow", recheck); document.addEventListener("visibilitychange", visible);
    return () => { window.removeEventListener("focus", recheck); window.removeEventListener("pageshow", recheck); document.removeEventListener("visibilitychange", visible); };
  }, [load]);
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);
  useEffect(() => { if (state.confirm) confirmation.current?.focus(); }, [state.confirm]);
  async function perform(action: "upload" | "delete" | "download") {
    const selected = current.current;
    if (working.current || selected.phase !== "ready" || selected.refresh) return;
    if (action === "upload" && (!selected.file || (selected.cv && selected.confirm !== "replace"))) return;
    if (action === "delete" && (!selected.cv || selected.confirm !== "delete")) return;
    if (action === "download" && !selected.cv) return;
    const request = ++generation.current;
    working.current = true; setBusy(true); setError(null); setNotice("");
    try {
      if (action === "download") {
        const blob = await client.downloadCv(account.id, selected.cv!);
        if (!mounted.current || request !== generation.current) return;
        const url = URL.createObjectURL(blob);
        const timer = setTimeout(() => { URL.revokeObjectURL(url); urls.current.delete(url); }, 1000);
        urls.current.set(url, timer);
        const anchor = document.createElement("a"); anchor.href = url; anchor.download = selected.cv!.filename;
        try { document.body.append(anchor); anchor.click(); } finally { anchor.remove(); }
        setNotice("Your CV download was requested.");
      } else {
        const result = action === "upload" ? await client.uploadCv(account.id, selected.cv?.id ?? null, selected.file!) : await client.deleteCv(account.id, selected.cv!.id);
        if (!mounted.current || request !== generation.current) return;
        if (result.user_id !== account.id) { lost(); return; }
        if (picker.current) picker.current.value = "";
        set({ phase: "ready", cv: result.cv, file: null, confirm: null, refresh: false });
        setNotice(action === "delete" ? "Your CV was deleted." : "Your CV was saved.");
      }
    } catch (cause) {
      if (!mounted.current || request !== generation.current) return;
      const problem = failure(cause);
      if (problem) set({ ...current.current, confirm: null, refresh: current.current.refresh || problem.status === 409 || (action !== "download" && (problem.status === 0 || problem.status >= 500)) });
    } finally { if (mounted.current && request === generation.current) { working.current = false; setBusy(false); } }
  }
  const blocked = busy || state.phase !== "ready" || state.refresh;
  return <div className="cv-controls" aria-busy={busy || state.phase === "loading"}>
    <p className="card-copy">Your CV stays private. It is stored for you, without rendering, extraction or AI analysis.</p>
    {notice && <p role="status" className="notice">{notice}</p>}
    {error && <div role="alert" className="error-summary" tabIndex={-1} ref={alert}>{error.message}{error.fields.file?.map(message => <p key={message}>{message}</p>)}</div>}
    {state.phase === "loading" ? <p role="status">Loading your private CV…</p> : state.phase === "failed" ? <p>CV status could not be loaded.</p> : <>
      <p>Private CV for {account.email}</p>
      {state.cv ? <dl className="account-details"><div><dt>{state.refresh ? "Last loaded CV" : "Current CV"}</dt><dd>{state.cv.filename}</dd></div><div><dt>Size</dt><dd>{state.cv.size.toLocaleString()} bytes</dd></div><div><dt>Uploaded</dt><dd><time dateTime={state.cv.uploaded_at}>{new Date(state.cv.uploaded_at).toLocaleString()}</time></dd></div></dl> : <p>No CV uploaded.</p>}
    </>}
    {state.refresh && <p className="notice">The outcome may have changed. Refresh CV status before trying another action. Your selected file is kept.</p>}
    <div className="field"><label htmlFor="cv-file">Choose a PDF</label><input ref={picker} id="cv-file" type="file" accept=".pdf,application/pdf" aria-describedby="cv-rules" disabled={busy || !!state.confirm} onChange={event => {
      const file = event.target.files?.[0] ?? null; const errors = cvFileErrors(file);
      if (errors.length) event.target.value = "";
      set({ ...current.current, file: errors.length ? null : file, confirm: null }); setNotice(""); setError(errors.length ? new AccountError("Please check the selected file.", 400, { file: errors }) : null);
    }} /><p id="cv-rules" className="field-hint">PDF only, from 1 byte up to 5 MiB. Selecting a file does not upload it.</p></div>
    {state.file && <><p className="cv-filename">Selected: {state.file.name} ({state.file.size.toLocaleString()} bytes)</p><button className="text-button" disabled={busy} onClick={() => { if (picker.current) picker.current.value = ""; set({ ...current.current, file: null, confirm: null }); setError(null); }}>Cancel selection</button></>}
    {state.confirm ? <section className="cv-confirm" aria-labelledby="cv-confirm-title"><h3 id="cv-confirm-title" tabIndex={-1} ref={confirmation}>{state.confirm === "replace" ? "Replace your current CV?" : "Delete your current CV?"}</h3><p>{state.cv?.filename} will be {state.confirm === "replace" ? "replaced by the selected file" : "removed"}. This cannot be undone.</p><button className="primary" disabled={blocked} onClick={() => void perform(state.confirm === "replace" ? "upload" : "delete")}>{state.confirm === "replace" ? "Confirm replacement" : "Confirm deletion"}</button><button className="text-button" disabled={busy} onClick={() => set({ ...current.current, confirm: null })}>Cancel confirmation</button></section> : <>
      <button className="primary" disabled={blocked || !state.file} onClick={() => state.cv ? set({ ...current.current, confirm: "replace" }) : void perform("upload")}>{busy ? "Please wait…" : state.cv ? "Replace CV" : "Upload CV"}</button>
      {state.cv && <><button className="text-button" disabled={blocked} onClick={() => void perform("download")}>Download CV</button><button className="text-button" disabled={blocked || !!state.file} onClick={() => set({ ...current.current, confirm: "delete" })}>Delete CV</button></>}
    </>}
    <button className="text-button refresh" disabled={busy || state.phase === "loading" || !!state.confirm} onClick={() => void load()}>Refresh CV status</button>
    <div className="profile-actions"><button className="text-button" onClick={() => { generation.current++; release(); onBack(); }}>Back to account</button><button className="text-button" onClick={() => { generation.current++; release(); onSignOut(); }}>Sign out</button></div>
  </div>;
}
