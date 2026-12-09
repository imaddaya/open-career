import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import AccountScreen from "../app/account-screen";
import CvScreen from "../app/cv-screen";
import { AccountError, AccountsClient, type Account } from "../lib/accounts";
import { CV_MAX_BYTES, type CvFile, type PrivateCv } from "../lib/cv";
const user: Account = { id: 1, email: "sam@example.test", first_name: "Sam", last_name: "", email_verified: true, login_email_code_enabled: true };
const cv: CvFile = { id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", filename: "Synthetic.pdf", size: 3, uploaded_at: "2026-12-09T12:00:00Z" };
const next = { ...cv, id: "11111111-2222-4333-8444-555555555555", filename: "Next.pdf" };
const chosen = () => new File(["pdf"], "Next.pdf", { type: "application/pdf" });
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done; }); return { promise, resolve }; }
async function open(current: CvFile | null = cv) {
  const client = new AccountsClient(); vi.spyOn(client, "current").mockResolvedValue(user);
  const read = vi.spyOn(client, "getCv").mockResolvedValue({ user_id: 1, cv: current });
  const rendered = render(<AccountScreen client={client} />);
  await userEvent.click(await screen.findByRole("button", { name: "Manage private CV" }));
  await screen.findByText(`Private CV for ${user.email}`);
  return { ...rendered, client, read };
}
function select(file = chosen()) { fireEvent.change(screen.getByLabelText("Choose a PDF"), { target: { files: [file] } }); }
describe("private CV controls", () => {
  it("opens from account, displays private metadata and never renders a PDF", async () => {
    const { container } = await open();
    expect(screen.getByText(cv.filename)).toBeVisible(); expect(screen.getByText("3 bytes")).toBeVisible();
    expect(screen.getByLabelText("Choose a PDF")).toHaveAccessibleDescription(/5 MiB/);
    expect(container.querySelector("iframe,object,embed,canvas")).toBeNull();
  });
  it("uploads only after explicit action and can cancel a selection without a request", async () => {
    const { client } = await open(null); const upload = vi.spyOn(client, "uploadCv").mockResolvedValue({ user_id: 1, cv: next });
    expect(screen.getByText("No CV uploaded.")).toBeVisible(); select(); expect(upload).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Cancel selection" })); expect(upload).not.toHaveBeenCalled();
    select(); await userEvent.click(screen.getByRole("button", { name: "Upload CV" }));
    expect(upload).toHaveBeenCalledWith(1, null, expect.any(File)); expect(await screen.findByText("Your CV was saved.")).toBeVisible();
    expect(screen.queryByText(/Selected:/)).not.toBeInTheDocument(); expect(screen.getByText(next.filename)).toBeVisible();
  });
  it.each([new File(["x"], "bad.txt"), new File([], "empty.pdf"), new File([new Uint8Array(CV_MAX_BYTES + 1)], "large.pdf")])("blocks invalid selection $name", async file => {
    const { client } = await open(null); const upload = vi.spyOn(client, "uploadCv"); select(file);
    expect(screen.getByRole("alert")).toBeVisible(); expect(screen.getByRole("button", { name: "Upload CV" })).toBeDisabled(); expect(upload).not.toHaveBeenCalled();
  });
  it("requires replacement confirmation, keeps selection on cancel, and blocks duplicate writes", async () => {
    const { client, read } = await open(); const pending = deferred<PrivateCv>(); const upload = vi.spyOn(client, "uploadCv").mockReturnValue(pending.promise);
    select(); fireEvent.focus(window); expect(read).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Replace CV" })); expect(upload).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Replace your current CV?" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Cancel confirmation" })); expect(screen.getByText(/Selected:/)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Replace CV" }));
    const confirm = screen.getByRole("button", { name: "Confirm replacement" }); fireEvent.click(confirm); fireEvent.click(confirm);
    expect(upload).toHaveBeenCalledTimes(1); expect(upload).toHaveBeenCalledWith(1, cv.id, expect.any(File));
    fireEvent.focus(window); expect(read).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve({ user_id: 1, cv: next })); expect(screen.getByText(next.filename)).toBeVisible();
  });
  it("confirms or cancels deletion without optimistic removal", async () => {
    const { client } = await open(); const pending = deferred<PrivateCv>(); const remove = vi.spyOn(client, "deleteCv").mockReturnValue(pending.promise);
    await userEvent.click(screen.getByRole("button", { name: "Delete CV" })); await userEvent.click(screen.getByRole("button", { name: "Cancel confirmation" })); expect(remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete CV" })); await userEvent.click(screen.getByRole("button", { name: "Confirm deletion" }));
    expect(screen.getByText(cv.filename)).toBeVisible(); expect(remove).toHaveBeenCalledWith(1, cv.id);
    await act(async () => pending.resolve({ user_id: 1, cv: null })); expect(screen.getByText("No CV uploaded.")).toBeVisible();
  });
  it.each([new AccountError("Invalid PDF", 400, { file: ["Missing PDF marker."] }), new AccountError("Too large", 413), new AccountError("Security check failed", 403, {}, "csrf_failed")])("keeps selection after an ordinary rejected write: $message", async error => {
    const { client } = await open(null); vi.spyOn(client, "uploadCv").mockRejectedValue(error); select(); await userEvent.click(screen.getByRole("button", { name: "Upload CV" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(error.message); expect(screen.getByText(/Selected:/)).toBeVisible(); expect(screen.getByRole("button", { name: "Upload CV" })).toBeEnabled();
  });
  it.each([new AccountError("Network uncertain"), new AccountError("Storage unavailable", 503), new AccountError("Changed", 409, {}, "cv_conflict")])("requires explicit refresh and new confirmation after uncertainty: $message", async error => {
    const { client, read } = await open(); const upload = vi.spyOn(client, "uploadCv").mockRejectedValueOnce(error).mockResolvedValue({ user_id: 1, cv: { ...next, id: "99999999-2222-4333-8444-555555555555" } });
    select(); await userEvent.click(screen.getByRole("button", { name: "Replace CV" })); await userEvent.click(screen.getByRole("button", { name: "Confirm replacement" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(error.message); expect(screen.getByRole("button", { name: "Replace CV" })).toBeDisabled(); expect(upload).toHaveBeenCalledTimes(1); expect(read).toHaveBeenCalledTimes(1);
    read.mockResolvedValue({ user_id: 1, cv: next }); await userEvent.click(screen.getByRole("button", { name: "Refresh CV status" }));
    expect(await screen.findByText(next.filename)).toBeVisible(); expect(screen.getByText(/Selected:/)).toBeVisible(); expect(upload).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Replace CV" })); await userEvent.click(screen.getByRole("button", { name: "Confirm replacement" })); expect(upload.mock.calls[1][1]).toBe(next.id);
  });
  it.each([new AccountError("Changed owner", 0, {}, "owner_mismatch"), new AccountError("Signed out", 403, {}, "session_required")])("clears private data on identity/session loss: $message", async error => {
    const { client } = await open(); vi.spyOn(client, "uploadCv").mockRejectedValue(error); select(); await userEvent.click(screen.getByRole("button", { name: "Replace CV" })); await userEvent.click(screen.getByRole("button", { name: "Confirm replacement" }));
    expect(await screen.findByRole("button", { name: /^Sign in/ })).toBeVisible(); expect(screen.queryByText(cv.filename)).not.toBeInTheDocument(); expect(screen.queryByText(/Selected:/)).not.toBeInTheDocument();
  });
  it("ignores a late upload after navigating back", async () => {
    const { client } = await open(null); const pending = deferred<PrivateCv>(); vi.spyOn(client, "uploadCv").mockReturnValue(pending.promise); select(); await userEvent.click(screen.getByRole("button", { name: "Upload CV" }));
    await userEvent.click(screen.getByRole("button", { name: "Back to account" })); await screen.findByRole("button", { name: "Manage private CV" }); await act(async () => pending.resolve({ user_id: 1, cv: next })); expect(screen.queryByText(next.filename)).not.toBeInTheDocument();
  });
  it("does not expose old identity metadata when the account changes during a read", async () => {
    const client = new AccountsClient(); const pending = deferred<PrivateCv>(); const read = vi.spyOn(client, "getCv").mockReturnValueOnce(pending.promise).mockResolvedValue({ user_id: 2, cv: null });
    const callbacks = { onBack: vi.fn(), onSessionLost: vi.fn(), onSignOut: vi.fn() }; const page = render(<CvScreen account={user} client={client} {...callbacks} />);
    expect(screen.queryByText(user.email)).not.toBeInTheDocument(); page.rerender(<CvScreen account={{ ...user, id: 2, email: "lee@example.test" }} client={client} {...callbacks} />);
    await screen.findByText("Private CV for lee@example.test"); await act(async () => pending.resolve({ user_id: 1, cv })); expect(screen.queryByText(cv.filename)).not.toBeInTheDocument(); expect(read).toHaveBeenCalledWith(2);
  });
  it("downloads with the displayed filename and revokes the temporary URL on leaving", async () => {
    const create = vi.fn().mockReturnValue("blob:synthetic"); const revoke = vi.fn(); Object.defineProperty(URL, "createObjectURL", { configurable: true, value: create }); Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { expect(this.download).toBe(cv.filename); expect(this.href).toBe("blob:synthetic"); });
    const { client } = await open(); vi.spyOn(client, "downloadCv").mockResolvedValue(new Blob(["pdf"])); await userEvent.click(screen.getByRole("button", { name: "Download CV" }));
    expect(create).toHaveBeenCalledTimes(1); expect(click).toHaveBeenCalledTimes(1); await userEvent.click(screen.getByRole("button", { name: "Back to account" })); expect(revoke).toHaveBeenCalledWith("blob:synthetic"); click.mockRestore();
  });
  it("never creates a download URL for a late response after sign-out", async () => {
    const create = vi.fn(); Object.defineProperty(URL, "createObjectURL", { configurable: true, value: create }); const { client } = await open(); const pending = deferred<Blob>(); vi.spyOn(client, "downloadCv").mockReturnValue(pending.promise); vi.spyOn(client, "logout").mockResolvedValue();
    await userEvent.click(screen.getByRole("button", { name: "Download CV" })); await userEvent.click(screen.getByRole("button", { name: "Sign out" })); await act(async () => pending.resolve(new Blob(["pdf"]))); expect(create).not.toHaveBeenCalled();
  });
  it("revokes a download URL after the download handoff even while staying on the screen", async () => {
    const create = vi.fn().mockReturnValue("blob:timed"); const revoke = vi.fn(); Object.defineProperty(URL, "createObjectURL", { configurable: true, value: create }); Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const { client } = await open(); vi.spyOn(client, "downloadCv").mockResolvedValue(new Blob(["pdf"]));
    vi.useFakeTimers();
    try { await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Download CV" })); }); expect(revoke).not.toHaveBeenCalled(); act(() => vi.advanceTimersByTime(1000)); expect(revoke).toHaveBeenCalledWith("blob:timed"); }
    finally { vi.useRealTimers(); click.mockRestore(); }
  });
  it("does not create a blob URL after download failure and requires refresh for a version conflict", async () => {
    const create = vi.fn(); Object.defineProperty(URL, "createObjectURL", { configurable: true, value: create }); const { client, read } = await open();
    vi.spyOn(client, "downloadCv").mockRejectedValue(new AccountError("Your CV changed", 409, {}, "cv_conflict"));
    await userEvent.click(screen.getByRole("button", { name: "Download CV" })); expect(await screen.findByRole("alert")).toHaveTextContent("Your CV changed");
    expect(create).not.toHaveBeenCalled(); expect(read).toHaveBeenCalledTimes(1); expect(screen.getByRole("button", { name: "Download CV" })).toBeDisabled();
  });
  it("retains metadata after rejected deletion and requires refresh before a second deletion", async () => {
    const { client, read } = await open(); const remove = vi.spyOn(client, "deleteCv").mockRejectedValue(new AccountError("Uncertain delete"));
    await userEvent.click(screen.getByRole("button", { name: "Delete CV" })); fireEvent.focus(window); expect(read).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Confirm deletion" })); expect(await screen.findByRole("alert")).toHaveTextContent("Uncertain delete");
    expect(screen.getByText(cv.filename)).toBeVisible(); expect(screen.getByRole("button", { name: "Delete CV" })).toBeDisabled(); expect(remove).toHaveBeenCalledTimes(1);
  });
  it("retries a failed metadata read without a write and clears mismatched response identity", async () => {
    const client = new AccountsClient(); const read = vi.spyOn(client, "getCv").mockRejectedValueOnce(new AccountError("Offline")).mockResolvedValue({ user_id: 2, cv });
    const lost = vi.fn(); render(<CvScreen account={user} client={client} onBack={vi.fn()} onSessionLost={lost} onSignOut={vi.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Offline"); expect(screen.queryByText(cv.filename)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Refresh CV status" })); expect(lost).toHaveBeenCalledTimes(1); expect(read).toHaveBeenCalledTimes(2); expect(screen.queryByText(cv.filename)).not.toBeInTheDocument();
  });
});
