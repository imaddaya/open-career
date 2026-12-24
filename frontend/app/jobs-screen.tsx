"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccountError, AccountsClient, type Account } from "../lib/accounts";
import { STAGES, type Application, type JobPage, type Stage } from "../lib/jobs";
export default function JobsScreen({ client: supplied }: {
    client?: AccountsClient;
}) {
    const [client] = useState(() => supplied ?? new AccountsClient());
    const [user, setUser] = useState<Account | null>(null), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState("");
    const [jobs, setJobs] = useState<JobPage>({ count: 0, page: 1, results: [] }), [items, setItems] = useState<Application[]>([]);
    const [filters, setFilters] = useState({ q: "", location: "", arrangement: "" });
    const sequence = useRef(0), submitting = useRef(false);
    const load = useCallback(async (owner: Account, query: URLSearchParams, stillActive: () => boolean = () => true, refreshTracking = true) => {
        const current = ++sequence.current;
        try {
            const [page, applications] = await Promise.all([client.jobs(query), refreshTracking ? client.applications(owner.id) : Promise.resolve(null)]);
            if (stillActive() && current === sequence.current) {
                setJobs(page);
                if(applications!==null)setItems(applications);
                setError("");
            }
        }
        catch (cause) {
            if (stillActive() && current === sequence.current) {
                setError(cause instanceof Error ? cause.message : "Unable to load jobs.");
                if(cause instanceof AccountError && cause.status===403){setItems([]);setUser(null);}
            }
        }
    }, [client]);
    useEffect(() => { let active = true; void client.current().then(async (account) => { if (!active)
        return; if (!account?.email_verified) {
        setLoading(false);
        return;
    } setUser(account); await load(account, new URLSearchParams(), () => active); if (active)
        setLoading(false); }).catch(() => { if (active) {
        setError("Could not check your session. Reload to retry.");
        setLoading(false);
    } }); return () => { active = false; }; }, [client, load]);
    async function mutate(task: () => Promise<unknown>): Promise<boolean> { if (submitting.current || !user)
        return false; submitting.current = true; setBusy(true); setError(""); try {
        await task();
        await load(user, new URLSearchParams({ ...filters, page: String(jobs.page) }));
        return true;
    }
    catch (cause) {
        if(cause instanceof AccountError && cause.status===403){setItems([]);setUser(null);}
        setError(cause instanceof Error ? cause.message : "Unable to save. Reload and retry.");
        return false;
    }
    finally {
        submitting.current = false;
        setBusy(false);
    } }
    return <main className="jobs-shell"><header className="jobs-header"><Link href="/" className="brand">Open Career</Link><Link href="/">My account</Link></header><p className="eyebrow">FIND YOUR NEXT STEP</p><h1>Vacancies & your applications</h1><p>Browse salary-transparent opportunities and keep your own application notes. Saving a vacancy never sends an application to an employer.</p>
 {error && <p role="alert" className="error-summary">{error}</p>}
 {loading ? <p role="status">Loading your job workspace…</p> : !user ? <p><Link href="/">Sign in with a verified account</Link> to browse vacancies and manage your private applications.</p> : <>
 <form className="job-filters" onSubmit={event => { event.preventDefault(); void load(user, new URLSearchParams(filters),()=>true,false); }}><label>Keywords<input value={filters.q} maxLength={180} onChange={e => setFilters({ ...filters, q: e.target.value })}/></label><label>Job location<input value={filters.location} maxLength={180} onChange={e => setFilters({ ...filters, location: e.target.value })}/></label><label>Arrangement<select value={filters.arrangement} onChange={e => setFilters({ ...filters, arrangement: e.target.value })}><option value="">All arrangements</option><option value="onsite">On site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option></select></label><button disabled={busy}>Search vacancies</button></form>
 <section aria-label="Vacancies"><h2>{jobs.count} vacancies</h2><div className="job-grid">{jobs.results.map(job => <article className="job-card" key={job.id}>{job.is_demo && <p className="demo-label">FICTIONAL DEMO VACANCY</p>}<h3>{job.title}</h3><p>{job.company}</p><p>{job.location} · {job.arrangement}</p><p><strong>{job.salary_min}–{job.salary_max} {job.currency} / {job.pay_period}</strong></p><p>Company branch: {job.company_location}</p>{job.arrangement === "remote" && <p>Eligible countries: {job.eligible_countries.join(", ") || "Not specified — verify with employer"}. Time zones: {job.time_zones || "Not specified"}.</p>}<p>{job.description}</p><p>Required: {job.required_skills.join(", ")}</p><p>Optional: {job.optional_skills.join(", ") || "None listed"}</p><p><a href={job.source_url} target="_blank" rel="noreferrer">Original vacancy</a> · <a href={job.salary_source} target="_blank" rel="noreferrer">Salary source</a></p><button disabled={busy || items.some(item => item.job.id === job.id)} onClick={() => void mutate(() => client.saveJob(user.id, job.id))}>{items.some(item => item.job.id === job.id) ? "Saved" : "Save vacancy"}</button></article>)}</div>{jobs.count === 0 && <p>No matching vacancies. Try another search.</p>}<nav className="job-pagination" aria-label="Vacancy pages"><button disabled={jobs.page <= 1 || busy} onClick={() => void load(user, new URLSearchParams({ ...filters, page: String(jobs.page - 1) }),()=>true,false)}>Previous</button><span>Page {jobs.page}</span><button disabled={jobs.page * 20 >= jobs.count || busy} onClick={() => void load(user, new URLSearchParams({ ...filters, page: String(jobs.page + 1) }),()=>true,false)}>Next</button></nav></section>
 <section aria-label="Private applications"><h2>Your private application tracker</h2><p>Stages and notes are your own records, not employer feedback. An archived vacancy stays in your tracker.</p>{!items.length && <p>No saved vacancies yet.</p>}<div className="job-grid">{items.map(item => <ApplicationEditor key={item.id} item={item} busy={busy}
 onSave={(base, draft) => mutate(() => client.changeApplication(user.id, base, draft))}
 onRemove={base => mutate(() => client.changeApplication(user.id, base, {}, true))}/>)}</div><button disabled={busy} onClick={() => void load(user, new URLSearchParams({ ...filters, page: String(jobs.page) }))}>Reload jobs and tracking</button></section>
 </>}
 </main>;
}


type TrackingDraft = {stage: Stage; notes: string};
function ApplicationEditor({item, busy, onSave, onRemove}: {
    item: Application; busy: boolean;
    onSave: (base: Application, draft: TrackingDraft) => Promise<boolean>;
    onRemove: (base: Application) => Promise<boolean>;
}) {
    const [base, setBase] = useState(item);
    const [draft, setDraft] = useState<TrackingDraft>({stage: item.stage, notes: item.notes});
    const dirty = draft.stage !== base.stage || draft.notes !== base.notes;
    const changed = item.version !== base.version;
    if (changed && !dirty) {
        setBase(item);
        setDraft({stage: item.stage, notes: item.notes});
    }
    return <form className="job-card" onSubmit={async event => {
        event.preventDefault();
        if (await onSave(base, draft)) setBase({...base, ...draft});
    }}>
      <h3>{item.job.title}</h3><p>{item.job.company}{!item.job.active ? " · Archived" : ""}</p>
      {changed && dirty && <p role="status">The saved record changed. Your draft is kept; discard edits to use the latest saved values.</p>}
      <label>Stage for {item.job.title}<select aria-label={`Stage for ${item.job.title}`} name="stage" value={draft.stage} disabled={busy} onChange={event => setDraft({...draft, stage: event.target.value as Stage})}>{STAGES.map(stage => <option key={stage}>{stage}</option>)}</select></label>
      <label>Notes for {item.job.title}<textarea aria-label={`Notes for ${item.job.title}`} name="notes" maxLength={2000} value={draft.notes} disabled={busy} onChange={event => setDraft({...draft, notes: event.target.value})}/></label>
      <div className="job-actions"><button disabled={busy}>Save tracking changes</button>
        {(dirty || changed) && <button type="button" disabled={busy} onClick={() => {setBase(item); setDraft({stage: item.stage, notes: item.notes});}}>Discard tracking edits</button>}
        <button type="button" disabled={busy} onClick={() => {if (window.confirm("Remove this private tracking record?")) void onRemove(base);}}>Remove record</button>
      </div>
    </form>;
}
