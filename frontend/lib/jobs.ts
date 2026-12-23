export const STAGES = ["saved", "applied", "interview", "offer", "rejected", "withdrawn"] as const;
export type Stage = typeof STAGES[number];
export type Job = {
    id: number;
    title: string;
    company: string;
    company_location: string;
    location: string;
    arrangement: string;
    eligible_countries: string[];
    time_zones: string;
    required_skills: string[];
    optional_skills: string[];
    description: string;
    salary_min: string;
    salary_max: string;
    currency: string;
    pay_period: string;
    salary_source: string;
    source_url: string;
    source_id: string;
    published_at: string;
    closes_at: string | null;
    active: boolean;
    is_demo: boolean;
};
export type Application = {
    id: number;
    job: Job;
    stage: Stage;
    notes: string;
    version: number;
    updated_at: string;
};
export type JobPage = {
    count: number;
    page: number;
    results: Job[];
};
export function validJob(value: unknown): value is Job {
    if (!value || typeof value !== "object")
        return false;
    const j = value as Job;
    return Number.isSafeInteger(j.id) && j.id > 0 && [j.title, j.company, j.company_location, j.location, j.description, j.source_id].every(v => typeof v === "string") &&
        ["onsite", "hybrid", "remote"].includes(j.arrangement) && [j.required_skills, j.optional_skills, j.eligible_countries].every(v => Array.isArray(v) && v.every(s => typeof s === "string")) &&
        [j.source_url, j.salary_source].every(url => { try {
            return ["https:", "http:"].includes(new URL(url).protocol);
        }
        catch {
            return false;
        } }) &&
        typeof j.salary_min === "string" && typeof j.salary_max === "string" && Number(j.salary_min) > 0 && Number(j.salary_max) >= Number(j.salary_min) && Number.isFinite(Number(j.salary_max)) &&
        /^[A-Z]{3}$/.test(j.currency) && ["hour", "month", "year"].includes(j.pay_period) && typeof j.is_demo === "boolean";
}
export function validApplication(value: unknown): value is Application {
    if (!value || typeof value !== "object")
        return false;
    const a = value as Application;
    return Number.isSafeInteger(a.id) && a.id > 0 && validJob(a.job) && STAGES.includes(a.stage) && typeof a.notes === "string" && a.notes.length <= 2000 && Number.isSafeInteger(a.version) && a.version > 0;
}
