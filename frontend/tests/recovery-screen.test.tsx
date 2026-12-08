import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import AccountScreen from "../app/account-screen";
import { AccountError, AccountsClient, type Account, type Verification } from "../lib/accounts";

const email = "unknown@example.test";
function resetChallenge(overrides: Partial<Verification> = {}): Verification {
  return { id: "11111111-1111-4111-8111-111111111111", purpose: "password_reset", email,
    expires_at: new Date(Date.now() + 1800_000).toISOString(), resend_after: new Date(Date.now() - 1000).toISOString(), ...overrides };
}
async function requestScreen() {
  const client = new AccountsClient();
  vi.spyOn(client, "current").mockResolvedValue(null);
  render(<AccountScreen client={client} />);
  await userEvent.click(await screen.findByRole("button", { name: "Forgot password?" }));
  return client;
}
async function resetScreen(verification = resetChallenge()) {
  const client = await requestScreen();
  vi.spyOn(client, "forgotPassword").mockResolvedValue(verification);
  await userEvent.type(screen.getByLabelText("Email address"), email);
  await userEvent.click(screen.getByRole("button", { name: "Request reset code" }));
  await screen.findByRole("heading", { name: "Reset your password" });
  return { client, verification };
}
async function fill(password = " seven letters ", confirmation = password) {
  await userEvent.type(screen.getByLabelText("Email code"), "012345");
  const input = screen.getByLabelText("New password", { exact: true });
  const confirm = screen.getByLabelText("Confirm new password");
  fireEvent.change(input, { target: { value: password } });
  fireEvent.change(confirm, { target: { value: confirmation } });
  return { input, confirm, code: screen.getByLabelText("Email code") };
}
afterEach(() => vi.useRealTimers());

describe("password recovery screens", () => {
  it("uses generic wording before and after requesting a challenge for an unknown address", async () => {
    const { client } = await resetScreen();
    expect(client.forgotPassword).toHaveBeenCalledWith(email);
    expect(screen.getByText(/If an active account exists, check your email for a reset code/)).toBeVisible();
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
    expect(screen.getByLabelText("New password", { exact: true })).toHaveAccessibleDescription(/New password requirements:.*15–128.*Spaces and passphrases.*different from your current password/);
    expect(screen.getByLabelText("New password", { exact: true })).toHaveAttribute("minlength", "15");
    expect(screen.getByLabelText("New password", { exact: true })).toHaveAttribute("maxlength", "128");
    expect(screen.getByLabelText("Confirm new password")).toHaveAttribute("autocomplete", "new-password");
  });
  it.each([true, false])("returns to explicit login after reset, notification_sent=%s, without mutation retry", async notification_sent => {
    const { client, verification } = await resetScreen();
    const reset = vi.spyOn(client, "resetPassword").mockResolvedValue({ reset: true, notification_sent });
    const verify = vi.spyOn(client, "verify");
    const login = vi.spyOn(client, "login");
    const inputs = await fill();
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Your password was reset");
    expect(screen.getByRole("status")).toHaveTextContent(notification_sent ? "Your password was reset. Sign in with your new password." : "Your password was reset. The confirmation email could not be sent. Sign in with your new password.");
    expect(reset).toHaveBeenCalledExactlyOnceWith(verification, "012345", " seven letters ");
    expect(verify).not.toHaveBeenCalled();
    expect(login).not.toHaveBeenCalled();
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveValue("");
    for (const input of Object.values(inputs)) expect(input).toHaveValue("");
  });
  it("rejects confirmation mismatch locally, clears secrets and associates the error", async () => {
    const { client } = await resetScreen();
    const reset = vi.spyOn(client, "resetPassword");
    const inputs = await fill(" seven letters ", "seven letters  ");
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(await screen.findByRole("alert")).toHaveFocus();
    expect(inputs.confirm).toHaveAccessibleDescription(/must match exactly/);
    for (const input of Object.values(inputs)) expect(input).toHaveValue("");
    expect(reset).not.toHaveBeenCalled();
  });
  it.each([14, 129])("rejects a %i-character new password locally without a reset request", async length => {
    const { client } = await resetScreen();
    const reset = vi.spyOn(client, "resetPassword");
    const { input } = await fill("a".repeat(length));
    fireEvent.submit(input.closest("form")!);
    expect(await screen.findByRole("alert")).toHaveFocus();
    expect(input).toHaveAccessibleDescription(/Use 15–128 characters for your new password/);
    expect(reset).not.toHaveBeenCalled();
  });
  it("accepts the maximum-length passphrase without trimming or requiring composition rules", async () => {
    const { client } = await resetScreen();
    const reset = vi.spyOn(client, "resetPassword").mockResolvedValue({ reset: true, notification_sent: true });
    const password = ` ${"a".repeat(126)} `;
    await fill(password);
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    await screen.findByRole("heading", { name: "Welcome back" });
    expect(reset).toHaveBeenCalledWith(expect.anything(), "012345", password);
  });
  it.each([
    new AccountError("Check the highlighted fields.", 400, { password: ["Choose a different password."] }),
    new AccountError("Invalid code.", 400, { code: ["Check all six digits."] }, "invalid_code"),
    new AccountError("Security check failed. Please submit again.", 403, {}, "csrf_failed"),
    new AccountError("Cannot connect to the account service."),
  ])("shows a reset failure without success or automatic retry: %s", async failure => {
    const { client } = await resetScreen();
    const reset = vi.spyOn(client, "resetPassword").mockRejectedValue(failure);
    const inputs = await fill();
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(failure.message);
    expect(screen.getByRole("alert")).toHaveFocus();
    for (const input of Object.values(inputs)) expect(input).toHaveValue("");
    if (failure.fields.password) expect(inputs.input).toHaveAccessibleDescription(/Choose a different password/);
    if (failure.fields.code) expect(inputs.code).toHaveAccessibleDescription(/Check all six digits/);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Reset password" })).toBeEnabled();
    expect(screen.queryByText(/Your password was reset/)).not.toBeInTheDocument();
  });
  it.each(["code_expired", "code_locked"])("requires replacement after %s and uses the newest ID", async code => {
    const { client, verification } = await resetScreen();
    const replacement = resetChallenge({ id: "22222222-2222-4222-8222-222222222222" });
    const reset = vi.spyOn(client, "resetPassword").mockRejectedValueOnce(new AccountError("Code rejected.", 400, {}, code))
      .mockResolvedValueOnce({ reset: true, notification_sent: true });
    const resend = vi.spyOn(client, "resend").mockResolvedValue(replacement);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Request a new code");
    expect(screen.getByRole("button", { name: "Reset password" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Resend code" }));
    expect(resend).toHaveBeenCalledWith(verification);
    expect(await screen.findByRole("status")).toHaveTextContent("Use the newest email");
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    await screen.findByRole("heading", { name: "Welcome back" });
    expect(reset).toHaveBeenLastCalledWith(replacement, "012345", " seven letters ");
  });
  it("keeps the current ID after resend 503 while clearing code/new-password fields", async () => {
    const { client, verification } = await resetScreen();
    vi.spyOn(client, "resend").mockRejectedValue(new AccountError("Email delivery was not confirmed.", 503, {}, "email_unavailable"));
    const reset = vi.spyOn(client, "resetPassword").mockResolvedValue({ reset: true, notification_sent: true });
    const inputs = await fill();
    await userEvent.click(screen.getByRole("button", { name: "Resend code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your current code remains selected");
    for (const input of Object.values(inputs)) expect(input).toHaveValue("");
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    await screen.findByRole("heading", { name: "Welcome back" });
    expect(reset).toHaveBeenCalledWith(verification, "012345", " seven letters ");
  });
  it("shows request delivery failure without claiming success or automatically sending again", async () => {
    const client = await requestScreen();
    const forgot = vi.spyOn(client, "forgotPassword").mockRejectedValue(new AccountError("Email delivery was not confirmed.", 503, {}, "email_unavailable"));
    await userEvent.type(screen.getByLabelText("Email address"), email);
    await userEvent.click(screen.getByRole("button", { name: "Request reset code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("not confirmed");
    expect(screen.queryByLabelText("New password", { exact: true })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Request reset code" })).toBeEnabled();
    expect(forgot).toHaveBeenCalledTimes(1);
  });
  it("uses server cooldown and 429 retry delays without automatic send/reset retries", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date("2026-12-08T18:00:00Z"));
    const { client } = await resetScreen(resetChallenge({ resend_after: new Date(Date.now() + 60_000).toISOString() }));
    expect(screen.getByRole("button", { name: "Resend available in 60s" })).toBeDisabled();
    const reset = vi.spyOn(client, "resetPassword").mockRejectedValue(new AccountError("Please wait.", 429, {}, undefined, 5));
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please wait");
    expect(screen.getByRole("button", { name: "Reset password" })).toBeDisabled();
    await act(async () => vi.advanceTimersByTime(5000));
    expect(screen.getByRole("button", { name: "Reset password" })).toBeEnabled();
    expect(reset).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTime(55_000));
    expect(screen.getByRole("button", { name: "Resend code" })).toBeEnabled();
  });
  it("suppresses background restoration in both request/reset screens and safely cancels", async () => {
    const client = await requestScreen();
    fireEvent(window, new Event("focus"));
    fireEvent(window, new Event("pageshow"));
    expect(client.current).toHaveBeenCalledTimes(1);
    vi.spyOn(client, "forgotPassword").mockResolvedValue(resetChallenge());
    const reset = vi.spyOn(client, "resetPassword");
    await userEvent.type(screen.getByLabelText("Email address"), email);
    await userEvent.click(screen.getByRole("button", { name: "Request reset code" }));
    await screen.findByLabelText("New password", { exact: true });
    await fill();
    fireEvent(window, new Event("focus"));
    fireEvent(document, new Event("visibilitychange"));
    expect(client.current).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel and return to sign in" }));
    expect(await screen.findByLabelText("Password")).toHaveValue("");
    expect(screen.queryByLabelText("New password", { exact: true })).not.toBeInTheDocument();
    expect(reset).not.toHaveBeenCalled();
  });
  it("does not let an older session response replace recovery entry", async () => {
    let finish!: (value: Account) => void;
    const old = new Promise<Account>(resolve => { finish = resolve; });
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockReturnValueOnce(old).mockResolvedValueOnce(null);
    render(<AccountScreen client={client} />);
    fireEvent(window, new Event("focus"));
    await userEvent.click(await screen.findByRole("button", { name: "Forgot password?" }));
    await act(async () => finish({ id: 1, email: "other@example.test", first_name: "Other", last_name: "", email_verified: true, login_email_code_enabled: true }));
    expect(screen.getByRole("button", { name: "Request reset code" })).toBeVisible();
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
  });
  it("clears secrets, blocks duplicates/cancel and suppresses restoration during reset mutation", async () => {
    const { client } = await resetScreen();
    let finish!: (value: { reset: true; notification_sent: boolean }) => void;
    const reset = vi.spyOn(client, "resetPassword").mockReturnValue(new Promise(resolve => { finish = resolve; }));
    const inputs = await fill();
    const form = inputs.input.closest("form")!;
    await userEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(screen.getByRole("button", { name: "Cancel and return to sign in" })).toBeDisabled();
    for (const input of Object.values(inputs)) expect(input).toHaveValue("");
    fireEvent.submit(form);
    fireEvent(window, new Event("focus"));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(client.current).toHaveBeenCalledTimes(1);
    await act(async () => finish({ reset: true, notification_sent: false }));
    expect(await screen.findByRole("status")).toHaveTextContent("Your password was reset");
  });
});
