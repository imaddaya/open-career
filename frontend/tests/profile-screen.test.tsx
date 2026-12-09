import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import AccountScreen from "../app/account-screen";
import ProfileScreen from "../app/profile-screen";
import { AccountError, AccountsClient, type Account } from "../lib/accounts";
import { PROFILE_FIELDS, type ApplicantProfile } from "../lib/profile";

const sam: Account = { id: 1, email: "sam@example.test", first_name: "Sam", last_name: "", email_verified: true, login_email_code_enabled: true };
const lee = { ...sam, id: 2, email: "lee@example.test" };
const blank: ApplicantProfile = { user_id: 1, headline: "", location: "", about: "", portfolio_url: "", github_url: "", updated_at: null };
const saved: ApplicantProfile = { ...blank, headline: "Synthetic engineer", location: "Chosen location", about: "First paragraph.\n\nSecond paragraph.", portfolio_url: "https://example.test/work", github_url: "https://github.com/synthetic-example", updated_at: "2026-12-08T18:00:00Z" };
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done; }); return { promise, resolve }; }
async function openProfile(profile = saved) {
  const client = new AccountsClient();
  vi.spyOn(client, "current").mockResolvedValue(sam);
  const read = vi.spyOn(client, "getProfile").mockResolvedValue(profile);
  const rendered = render(<AccountScreen client={client} />);
  await userEvent.click(await screen.findByRole("button", { name: "View private applicant profile" }));
  await screen.findByRole("button", { name: "Edit profile" });
  return { client, read, ...rendered };
}
const field = (name: string) => screen.getByLabelText(new RegExp(`^${name}`));
async function editHeadline(value = "New private headline") {
  await userEvent.click(screen.getByRole("button", { name: "Edit profile" }));
  fireEvent.change(field("Headline"), { target: { value } });
}

describe("private applicant profile screens", () => {
  it("waits for the profile read before displaying identity/details and keeps blank fields honest", async () => {
    const pending = deferred<ApplicantProfile>();
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue(sam);
    const read = vi.spyOn(client, "getProfile").mockReturnValue(pending.promise);
    const update = vi.spyOn(client, "updateProfile");
    render(<AccountScreen client={client} />);
    await userEvent.click(await screen.findByRole("button", { name: "View private applicant profile" }));
    expect(screen.getByRole("status")).toHaveTextContent("Loading your private profile");
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
    await act(async () => pending.resolve(blank));
    expect(await screen.findByText("Your profile is blank. All five fields are optional.")).toBeVisible();
    expect(screen.getAllByText("Not added")).toHaveLength(5);
    expect(screen.getByText("Not saved yet.")).toBeVisible();
    expect(read).toHaveBeenCalledWith(1);
    expect(update).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Edit profile" }));
    for (const name of ["Headline", "Location", "About you", "Portfolio URL", "GitHub URL"]) {
      expect(field(name)).not.toBeRequired(); expect(field(name)).toHaveValue("");
    }
    expect(field("Headline")).toHaveAttribute("maxlength", "160");
    expect(field("About you")).toHaveAttribute("maxlength", "2000");
    expect(field("Portfolio URL")).toHaveAttribute("maxlength", "2048");
    expect(field("GitHub URL")).toHaveAccessibleDescription(/HTTPS link on github.com or www.github.com/);
    expect(screen.queryByLabelText(/user_id|updated_at/i)).not.toBeInTheDocument();
  });
  it("renders saved paragraphs and safe external anchors without fetching or interpreting content", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch");
    const { container } = await openProfile({ ...saved, headline: '<img src=x onerror="alert(1)">', about: "<script>alert(1)</script>\n\nA plain paragraph." });
    expect(screen.getByText('<img src=x onerror="alert(1)">')).toBeVisible();
    expect(container.querySelector("img,script")).toBeNull();
    expect(container.querySelector(".profile-about")).toHaveTextContent("<script>alert(1)</script>");
    expect(container.querySelector(".profile-about")?.textContent).toContain("\n\n");
    for (const url of [saved.portfolio_url, saved.github_url]) {
      const anchor = screen.getByRole("link", { name: url });
      expect(anchor).toHaveAttribute("href", url); expect(anchor).toHaveAttribute("target", "_blank");
      expect(anchor).toHaveAttribute("rel", "noopener noreferrer");
    }
    expect(container.querySelector("time")).toHaveAttribute("datetime", saved.updated_at);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("does not create an unsafe clickable anchor even if a supplied client returns one", async () => {
    await openProfile({ ...saved, portfolio_url: "javascript:alert(1)", github_url: "https://github.com.evil.test/user" });
    expect(screen.getByText("javascript:alert(1)")).toBeVisible();
    expect(screen.queryByRole("link", { name: "javascript:alert(1)" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "https://github.com.evil.test/user" })).not.toBeInTheDocument();
  });
  it("sends only changed fields, blocks duplicates and waits for server values/timestamp", async () => {
    const { client, container } = await openProfile();
    const pending = deferred<ApplicantProfile>();
    const update = vi.spyOn(client, "updateProfile").mockReturnValue(pending.promise);
    await editHeadline("  Draft headline  ");
    const form = field("Headline").closest("form")!;
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.getByRole("button", { name: "Saving profile…" })).toBeDisabled();
    expect(field("Headline")).toHaveValue("  Draft headline  ");
    expect(screen.queryByText("Your private profile was saved.")).not.toBeInTheDocument();
    fireEvent.submit(form);
    expect(update).toHaveBeenCalledExactlyOnceWith(1, { headline: "Draft headline" });
    const result = { ...saved, headline: "Server accepted headline", about: "A concurrent update", updated_at: "2026-12-08T19:00:00Z" };
    await act(async () => pending.resolve(result));
    expect(await screen.findByRole("status")).toHaveTextContent("Your private profile was saved.");
    expect(screen.getByText(result.headline)).toBeVisible();
    expect(screen.getByText(result.about)).toBeVisible();
    expect(container.querySelector("time")).toHaveAttribute("datetime", result.updated_at);
  });
  it("sends an explicit empty string to clear a field and omits unrelated values", async () => {
    const { client } = await openProfile();
    const update = vi.spyOn(client, "updateProfile").mockResolvedValue({ ...saved, headline: "" });
    await editHeadline("");
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    await screen.findByRole("button", { name: "Edit profile" });
    expect(update).toHaveBeenCalledWith(1, { headline: "" });
    expect(screen.getByText("Not added")).toBeVisible();
    expect(screen.getByText(saved.location)).toBeVisible();
  });
  it("prevents an empty/no-change PATCH, including surrounding whitespace only", async () => {
    const { client } = await openProfile();
    const update = vi.spyOn(client, "updateProfile");
    await userEvent.click(screen.getByRole("button", { name: "Edit profile" }));
    expect(screen.getByRole("button", { name: "Save profile" })).toBeDisabled();
    fireEvent.change(field("Headline"), { target: { value: `  ${saved.headline}  ` } });
    expect(screen.getByRole("button", { name: "Save profile" })).toBeDisabled();
    fireEvent.submit(field("Headline").closest("form")!);
    expect(update).not.toHaveBeenCalled();
  });
  it("cancel discards unsaved edits, rechecks the server and never saves", async () => {
    const { client, read } = await openProfile();
    const update = vi.spyOn(client, "updateProfile");
    await editHeadline();
    await userEvent.click(screen.getByRole("button", { name: "Cancel edits" }));
    expect(await screen.findByText(saved.headline)).toBeVisible();
    expect(screen.queryByDisplayValue("New private headline")).not.toBeInTheDocument();
    expect(read).toHaveBeenCalledTimes(2); expect(update).not.toHaveBeenCalled();
  });
  it.each([
    new AccountError("Please check the highlighted fields.", 400, { headline: ["Use a shorter headline."] }),
    new AccountError("Cannot connect to the account service."),
    new AccountError("Security check failed. Please submit again.", 403, {}, "csrf_failed"),
    new AccountError("The profile service is unavailable.", 503),
  ])("preserves the complete draft after a failed save and retries only on explicit Save: %s", async failure => {
    const { client } = await openProfile();
    const update = vi.spyOn(client, "updateProfile").mockRejectedValueOnce(failure).mockResolvedValueOnce({ ...saved, headline: "New private headline" });
    await editHeadline();
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(failure.message);
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(field("Headline")).toHaveValue("New private headline");
    expect(field("About you")).toHaveValue(saved.about);
    if (failure.fields.headline) expect(field("Headline")).toHaveAccessibleDescription(/Use a shorter headline/);
    expect(update).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByRole("status")).toHaveTextContent("was saved");
    expect(update).toHaveBeenCalledTimes(2);
  });
  it.each([["Headline", "a".repeat(161)], ["About you", "a".repeat(2001)], ["Portfolio URL", "ftp://example.test"], ["GitHub URL", "https://github.com.evil.test/user"]])("shows local %s validation without sending or discarding the draft", async (name, value) => {
    const { client } = await openProfile();
    const update = vi.spyOn(client, "updateProfile");
    await userEvent.click(screen.getByRole("button", { name: "Edit profile" }));
    fireEvent.change(field(name), { target: { value } });
    fireEvent.submit(field(name).closest("form")!);
    expect(await screen.findByRole("alert")).toHaveFocus();
    expect(field(name)).toHaveAttribute("aria-invalid", "true");
    expect(field(name)).toHaveValue(value); expect(update).not.toHaveBeenCalled();
  });
  it("has explicit loading retry with no private content after a read fails", async () => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue(sam);
    const read = vi.spyOn(client, "getProfile").mockRejectedValueOnce(new AccountError("Cannot connect.")).mockResolvedValueOnce(saved);
    render(<AccountScreen client={client} />);
    await userEvent.click(await screen.findByRole("button", { name: "View private applicant profile" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot connect.");
    expect(screen.queryByText(saved.headline)).not.toBeInTheDocument();
    expect(read).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Retry profile" }));
    expect(await screen.findByText(saved.headline)).toBeVisible(); expect(read).toHaveBeenCalledTimes(2);
  });
  it("suppresses focus/history restoration while editing so drafts survive", async () => {
    const { client, read } = await openProfile();
    await editHeadline();
    fireEvent(window, new Event("focus")); fireEvent(window, new Event("pageshow")); fireEvent(document, new Event("visibilitychange"));
    expect(field("Headline")).toHaveValue("New private headline");
    expect(read).toHaveBeenCalledTimes(1); expect(client.current).toHaveBeenCalledTimes(1);
  });
  it("hides saved data during focus revalidation and clears it when the session is lost", async () => {
    const { read } = await openProfile();
    const pending = deferred<ApplicantProfile>();
    read.mockReturnValueOnce(pending.promise);
    fireEvent(window, new Event("focus"));
    expect(screen.queryByText(saved.headline)).not.toBeInTheDocument();
    // A late fulfilled response is checked again for the displayed owner.
    await act(async () => pending.resolve({ ...saved, user_id: 2 }));
    expect(await screen.findByLabelText("Password")).toBeVisible();
    expect(screen.queryByText(saved.headline)).not.toBeInTheDocument();
  });
  it.each(["read", "save"])("clears all private state and returns to sign-in on %s session loss", async step => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue(sam);
    const read = vi.spyOn(client, "getProfile");
    if (step === "read") read.mockRejectedValue(new AccountError("No session.", 403)); else read.mockResolvedValue(saved);
    vi.spyOn(client, "updateProfile").mockRejectedValue(new AccountError("Session changed.", 403, {}, "session_required"));
    render(<AccountScreen client={client} />);
    await userEvent.click(await screen.findByRole("button", { name: "View private applicant profile" }));
    if (step === "save") { await screen.findByRole("button", { name: "Edit profile" }); await editHeadline(); await userEvent.click(screen.getByRole("button", { name: "Save profile" })); }
    expect(await screen.findByLabelText("Password")).toHaveValue("");
    expect(screen.queryByDisplayValue("New private headline")).not.toBeInTheDocument();
    expect(screen.queryByText(saved.headline)).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("session changed or expired");
  });
  it("ignores a profile read that finishes after returning to the account", async () => {
    const pending = deferred<ApplicantProfile>();
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue(sam);
    vi.spyOn(client, "getProfile").mockReturnValue(pending.promise);
    render(<AccountScreen client={client} />);
    await userEvent.click(await screen.findByRole("button", { name: "View private applicant profile" }));
    await userEvent.click(screen.getByRole("button", { name: "Back to account" }));
    await screen.findByRole("heading", { name: "Your account" });
    await act(async () => pending.resolve(saved));
    expect(screen.queryByText(saved.headline)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your account" })).toBeVisible();
  });
  it("discards a fulfilled save response owned by another account without showing its fields", async () => {
    const { client } = await openProfile();
    const update = vi.spyOn(client, "updateProfile").mockResolvedValue({ ...saved, user_id: 2, headline: "Foreign private headline" });
    await editHeadline();
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByLabelText("Password")).toBeVisible();
    expect(screen.queryByText("Foreign private headline")).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue("New private headline")).not.toBeInTheDocument();
    expect(update).toHaveBeenCalledTimes(1);
  });
  it.each(["back", "logout"])("ignores a save that finishes after %s navigation", async navigation => {
    const { client } = await openProfile();
    const pending = deferred<ApplicantProfile>();
    vi.spyOn(client, "updateProfile").mockReturnValue(pending.promise);
    vi.spyOn(client, "logout").mockResolvedValue();
    await editHeadline();
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.getByRole("button", { name: "Cancel edits" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: navigation === "back" ? "Back to account" : "Sign out" }));
    await screen.findByRole("heading", { name: navigation === "back" ? "Your account" : "Welcome back" });
    await act(async () => pending.resolve({ ...saved, headline: "Late private result" }));
    expect(screen.queryByText("Late private result")).not.toBeInTheDocument();
    expect(screen.queryByText("Your private profile was saved.")).not.toBeInTheDocument();
  });
  it("unmounts drafts and ignores a previous identity's late read on identity change", async () => {
    const old = deferred<ApplicantProfile>(); const next = deferred<ApplicantProfile>();
    const client = new AccountsClient();
    vi.spyOn(client, "getProfile").mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
    const callbacks = { onBack: vi.fn(), onSignOut: vi.fn(), onSessionLost: vi.fn() };
    const mounted = render(<ProfileScreen account={sam} client={client} {...callbacks} />);
    mounted.rerender(<ProfileScreen account={lee} client={client} {...callbacks} />);
    await act(async () => old.resolve(saved));
    expect(screen.queryByText(saved.headline)).not.toBeInTheDocument();
    await act(async () => next.resolve({ ...blank, user_id: 2, headline: "Lee's own profile" }));
    expect(await screen.findByText("Lee's own profile")).toBeVisible();
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
  });
  it("keeps profile drafts and saved data out of browser storage", async () => {
    const storage = vi.spyOn(Storage.prototype, "setItem");
    const { client } = await openProfile();
    vi.spyOn(client, "updateProfile").mockResolvedValue({ ...saved, headline: "New private headline" });
    await editHeadline();
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    await screen.findByRole("button", { name: "Edit profile" });
    expect(storage).not.toHaveBeenCalled();
    expect(PROFILE_FIELDS).toHaveLength(5);
  });
});
