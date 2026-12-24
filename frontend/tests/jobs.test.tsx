import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import JobsScreen from "../app/jobs-screen";
import { AccountError, AccountsClient } from "../lib/accounts";
import { validJob, type Job, type Application } from "../lib/jobs";
const user = { id: 1, email: "synthetic@example.test", first_name: "Sam", last_name: "", email_verified: true, login_email_code_enabled: false };
const job: Job = { id: 1, title: "Junior Developer", company: "Fictional Demo", company_location: "Beirut", location: "Remote", arrangement: "remote", eligible_countries: ["Lebanon"], time_zones: "UTC+02", required_skills: ["Python"], optional_skills: ["SQL"], description: "A synthetic vacancy", salary_min: "1000.00", salary_max: "1500.00", currency: "USD", pay_period: "month", salary_source: "https://example.test/salary", source_url: "https://example.test/job", source_id: "DEMO1", published_at: "2026-12-22T00:00:00Z", closes_at: null, active: true, is_demo: true };
const item: Application = { id: 1, job, stage: "saved", notes: "", version: 1, updated_at: "2026-12-22T00:00:00Z" };
describe("jobs workspace", () => {
    it("keeps another record's draft and stale version when a save refreshes tracking", async () => {
        const other = {...item, id: 2, job: {...job, id: 2, title: "Another Developer"}};
        const client = new AccountsClient();
        vi.spyOn(client, "current").mockResolvedValue(user);
        vi.spyOn(client, "jobs").mockResolvedValue({count: 1, page: 1, results: [job]});
        vi.spyOn(client, "applications").mockResolvedValueOnce([item, other]).mockResolvedValue([
            {...item, version: 2, notes: "A newer saved note"}, {...other, version: 2, stage: "interview"},
        ]);
        const save = vi.spyOn(client, "changeApplication").mockImplementation(async (_owner, application) => {if (application.id === item.id) throw new AccountError("This application changed. Reload before saving.", 409);});
        render(<JobsScreen client={client}/>);
        await userEvent.type(await screen.findByLabelText("Notes for Junior Developer"), "Keep my unsaved note");
        await userEvent.selectOptions(screen.getByLabelText("Stage for Another Developer"), "interview");
        await userEvent.click(screen.getAllByRole("button", {name: "Save tracking changes"})[1]);
        await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.getAllByRole("button", {name: "Save tracking changes"})[0]).toBeEnabled());
        expect(screen.getByLabelText("Notes for Junior Developer")).toHaveValue("Keep my unsaved note");
        await userEvent.click(screen.getAllByRole("button", {name: "Save tracking changes"})[0]);
        expect(save.mock.calls[1][1].version).toBe(1);
        expect(save.mock.calls[1][2]).toEqual({stage: "saved", notes: "Keep my unsaved note"});
        await screen.findByRole("alert");
        expect(screen.getByLabelText("Notes for Junior Developer")).toHaveValue("Keep my unsaved note");
        await userEvent.click(screen.getByRole("button", {name: "Discard tracking edits"}));
        expect(screen.getByLabelText("Notes for Junior Developer")).toHaveValue("A newer saved note");
    });
    it("preserves an unsaved note on a transient tracking reload failure",async()=>{
        const client=new AccountsClient();vi.spyOn(client,"current").mockResolvedValue(user);vi.spyOn(client,"jobs").mockResolvedValue({count:1,page:1,results:[job]});
        const tracking=vi.spyOn(client,"applications").mockResolvedValueOnce([item]).mockRejectedValueOnce(new AccountError("Service temporarily unavailable",503)).mockResolvedValue([item]);
        render(<JobsScreen client={client}/>);
        const notes=await screen.findByLabelText("Notes for Junior Developer");await userEvent.type(notes,"Unsaved follow-up draft");
        await userEvent.click(screen.getByRole("button",{name:"Reload jobs and tracking"}));await screen.findByRole("alert");
        expect(notes).toHaveValue("Unsaved follow-up draft");expect(screen.queryByText("No saved vacancies yet.")).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole("button",{name:"Search vacancies"}));expect(tracking).toHaveBeenCalledTimes(2);expect(notes).toHaveValue("Unsaved follow-up draft");
        await userEvent.click(screen.getByRole("button",{name:"Reload jobs and tracking"}));await waitFor(()=>expect(tracking).toHaveBeenCalledTimes(3));expect(notes).toHaveValue("Unsaved follow-up draft");
    });
    it("requires verified sign-in and never loads private records anonymously", async () => { const client = new AccountsClient(); vi.spyOn(client, "current").mockResolvedValue(null); const read = vi.spyOn(client, "applications"); render(<JobsScreen client={client}/>); expect(await screen.findByText(/Sign in with a verified account/)).toBeVisible(); expect(read).not.toHaveBeenCalled(); });
    it("filters vacancies and saves a record without submitting to an employer", async () => {
        const client = new AccountsClient();
        vi.spyOn(client, "current").mockResolvedValue(user);
        const list = vi.spyOn(client, "jobs").mockResolvedValue({ count: 1, page: 1, results: [job] });
        let saved = false;
        vi.spyOn(client, "applications").mockImplementation(async () => saved ? [item] : []);
        const save = vi.spyOn(client, "saveJob").mockImplementation(async () => { saved = true; return item; });
        render(<JobsScreen client={client}/>);
        await screen.findByText("FICTIONAL DEMO VACANCY");
        await userEvent.type(screen.getByLabelText("Keywords"), "Python");
        await userEvent.click(screen.getByRole("button", { name: "Search vacancies" }));
        await waitFor(() => expect(list.mock.calls.at(-1)?.[0].get("q")).toBe("Python"));
        await userEvent.click(screen.getByRole("button", { name: "Save vacancy" }));
        await waitFor(() => expect(save).toHaveBeenCalledWith(1, 1));
        expect(await screen.findByRole("button", { name: "Saved" })).toBeDisabled();
    });
    it("passes the loaded version with private stage/notes edits and displays conflicts", async () => {
        const client = new AccountsClient();
        vi.spyOn(client, "current").mockResolvedValue(user);
        vi.spyOn(client, "jobs").mockResolvedValue({ count: 1, page: 1, results: [job] });
        vi.spyOn(client, "applications").mockResolvedValue([item]);
        const change = vi.spyOn(client, "changeApplication").mockRejectedValue(new Error("This application changed. Reload before saving."));
        render(<JobsScreen client={client}/>);
        const stage = await screen.findByLabelText("Stage for Junior Developer");
        await userEvent.selectOptions(stage, "interview");
        fireEvent.change(screen.getByLabelText("Notes for Junior Developer"), { target: { value: "Ask about team" } });
        await userEvent.click(screen.getByRole("button", { name: "Save tracking changes" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Reload before saving");
        expect(change).toHaveBeenCalledWith(1, item, { stage: "interview", notes: "Ask about team" });
    });
    it("rejects unsafe external URLs and incompatible salary data", () => { expect(validJob(job)).toBe(true); expect(validJob({ ...job, source_url: "javascript:alert(1)" })).toBe(false); expect(validJob({ ...job, salary_max: "999.00" })).toBe(false); expect(validJob({ ...job, required_skills: {} })).toBe(false); });
    it("rejects another session's private records at the client boundary", async () => { const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ user })).mockResolvedValueOnce(Response.json({ user_id: 2, applications: [item] })); await expect(new AccountsClient(fetcher).applications(1)).rejects.toMatchObject({ code: "owner_mismatch" }); });
});
