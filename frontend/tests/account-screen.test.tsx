import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import AccountScreen from "../app/account-screen";
import { AccountError, AccountsClient, type Account, type Purpose, type Verification } from "../lib/accounts";

const sam: Account = { id: 1, email: "sam@example.test", first_name: "Sam", last_name: "", email_verified: true, login_email_code_enabled: true };
const lee = { ...sam, id: 2, email: "lee@example.test", first_name: "Lee" };
function challenge(purpose: Purpose = "login", overrides: Partial<Verification> = {}): Verification {
  return { id: "11111111-1111-4111-8111-111111111111", purpose, email: sam.email,
    expires_at: new Date(Date.now() + 30 * 60_000).toISOString(), resend_after: new Date(Date.now() - 1000).toISOString(), ...overrides };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
async function signedOut(client = new AccountsClient()) {
  vi.spyOn(client, "current").mockResolvedValue(null);
  render(<AccountScreen client={client} />);
  await screen.findByRole("heading", { name: "Welcome back" });
  return client;
}
async function credentials(password = "  pass phrase  ") {
  await userEvent.type(screen.getByLabelText("Email address"), sam.email);
  await userEvent.type(screen.getByLabelText("Password"), password);
}
async function pendingLogin(client: AccountsClient, verification = challenge()) {
  vi.spyOn(client, "login").mockResolvedValue({ kind: "verification", verification });
  await credentials();
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByLabelText("Email code");
  return verification;
}
async function code(value = "012345") {
  await userEvent.type(screen.getByLabelText("Email code"), value);
  await userEvent.click(screen.getByRole("button", { name: "Confirm code" }));
}
afterEach(() => vi.useRealTimers());

describe("email verification account screens", () => {
  it("hides private content during restoration and shows verified returned account/security fields", async () => {
    const pending = deferred<Account>();
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockReturnValue(pending.promise);
    render(<AccountScreen client={client} />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking your session");
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
    await act(async () => pending.resolve(sam));
    expect(await screen.findByText(sam.email)).toBeVisible();
    expect(screen.getByText("Email verified")).toBeVisible();
    expect(screen.getByRole("button", { name: "Disable login email codes" })).toBeVisible();
    expect(screen.getByText("Not provided")).toBeVisible();
  });
  it("requests signup then verifies email and requires explicit sign-in, without retaining credentials", async () => {
    const client = await signedOut();
    const pending = challenge("signup");
    const register = vi.spyOn(client, "register").mockResolvedValue(pending);
    const verify = vi.spyOn(client, "verify").mockResolvedValue({ purpose: "signup" });
    const login = vi.spyOn(client, "login");
    await userEvent.click(screen.getByRole("button", { name: "Create an account" }));
    await userEvent.type(screen.getByLabelText("First name", { exact: false }), "Sam");
    await credentials("  long pass phrase  ");
    await userEvent.click(screen.getByRole("button", { name: "Request signup code" }));
    expect(register).toHaveBeenCalledWith({ email: sam.email, password: "  long pass phrase  ", first_name: "Sam", last_name: "" });
    await screen.findByRole("heading", { name: "Confirm your email" });
    expect(screen.getByText(/If this address can be registered/)).toBeVisible();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
    await code();
    expect(verify).toHaveBeenCalledWith(pending, "012345");
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Email confirmed. Sign in");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(login).not.toHaveBeenCalled();
  });
  it("keeps login private through focus/history events and only displays the final verified session", async () => {
    const client = await signedOut();
    const pending = await pendingLogin(client);
    const verify = vi.spyOn(client, "verify").mockResolvedValue({ purpose: "login", user: sam });
    fireEvent(window, new Event("focus"));
    fireEvent(window, new Event("pageshow"));
    fireEvent(document, new Event("visibilitychange"));
    expect(client.current).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    await code();
    expect(verify).toHaveBeenCalledWith(pending, "012345");
    expect(await screen.findByRole("heading", { name: "Your account" })).toBeVisible();
  });
  it("supports direct verified login when email codes are disabled", async () => {
    const client = await signedOut();
    vi.spyOn(client, "login").mockResolvedValue({ kind: "authenticated", user: { ...sam, login_email_code_enabled: false } });
    await credentials();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("button", { name: "Enable login email codes" })).toBeVisible();
    expect(screen.queryByLabelText("Email code")).not.toBeInTheDocument();
  });
  it("clears passwords immediately even on failure and blocks duplicate submits", async () => {
    const client = await signedOut();
    const pending = deferred<never>();
    const login = vi.spyOn(client, "login").mockReturnValue(pending.promise);
    await credentials();
    const input = screen.getByLabelText("Password");
    const form = input.closest("form")!;
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(input).toHaveValue("");
    expect(screen.getByRole("button", { name: "Please wait…" })).toBeDisabled();
    fireEvent.submit(form);
    expect(login).toHaveBeenCalledTimes(1);
    expect(login).toHaveBeenCalledWith({ email: sam.email, password: "  pass phrase  " });
  });
  it.each(["Invalid email or password.", "Cannot connect to the account service.", "Security check failed.", "Email delivery was not confirmed."])("shows credential error and erases password: %s", async message => {
    const client = await signedOut();
    vi.spyOn(client, "login").mockRejectedValue(new AccountError(message, 400, { email: ["Please check this address."] }));
    await credentials();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Email address")).toHaveAccessibleDescription("Please check this address.");
  });
  it("updates the challenge ID/times and clears the old code after successful resend", async () => {
    const client = await signedOut();
    const previous = await pendingLogin(client);
    const replacement = challenge("login", { id: "22222222-2222-4222-8222-222222222222" });
    const resend = vi.spyOn(client, "resend").mockResolvedValue(replacement);
    const verify = vi.spyOn(client, "verify").mockResolvedValue({ purpose: "login", user: sam });
    await userEvent.type(screen.getByLabelText("Email code"), "111111");
    await userEvent.click(screen.getByRole("button", { name: "Resend code" }));
    expect(resend).toHaveBeenCalledWith(previous);
    expect(await screen.findByRole("status")).toHaveTextContent("Use the newest email");
    expect(screen.getByLabelText("Email code")).toHaveValue("");
    await code();
    expect(verify).toHaveBeenCalledWith(replacement, "012345");
  });
  it("retains the previous challenge after resend delivery failure without claiming new delivery", async () => {
    const client = await signedOut();
    const previous = await pendingLogin(client);
    vi.spyOn(client, "resend").mockRejectedValue(new AccountError("Email delivery was not confirmed.", 503, {}, "email_unavailable"));
    const verify = vi.spyOn(client, "verify").mockResolvedValue({ purpose: "login", user: sam });
    await userEvent.click(screen.getByRole("button", { name: "Resend code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your current code remains selected");
    expect(screen.queryByText(/replacement code was requested/)).not.toBeInTheDocument();
    await code();
    expect(verify).toHaveBeenCalledWith(previous, "012345");
  });
  it.each(["code_expired", "code_locked"])("requires a replacement after server rejection %s", async errorCode => {
    const client = await signedOut();
    await pendingLogin(client);
    vi.spyOn(client, "verify").mockRejectedValue(new AccountError("Code rejected.", 400, {}, errorCode));
    vi.spyOn(client, "resend").mockResolvedValue(challenge("login", { id: "22222222-2222-4222-8222-222222222222" }));
    await code();
    expect(await screen.findByRole("alert")).toHaveTextContent("Request a new code");
    expect(screen.getByRole("button", { name: "Confirm code" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Resend code" }));
    expect(await screen.findByRole("button", { name: "Confirm code" })).toBeEnabled();
  });
  it("lets the server judge expiry instead of blocking a code based only on the device clock", async () => {
    const client = await signedOut();
    await pendingLogin(client, challenge("login", { expires_at: new Date(Date.now() - 1000).toISOString() }));
    vi.spyOn(client, "verify").mockResolvedValue({ purpose: "login", user: sam });
    expect(screen.getByRole("timer")).toHaveTextContent("0:00");
    await code();
    expect(await screen.findByText("Account ID")).toBeVisible();
  });
  it("clears a wrong code, associates its field error and permits a deliberate retry", async () => {
    const client = await signedOut();
    await pendingLogin(client);
    vi.spyOn(client, "verify").mockRejectedValue(new AccountError("Code rejected.", 400, { code: ["Check all six digits."] }, "invalid_code"));
    await code();
    expect(await screen.findByRole("alert")).toHaveFocus();
    expect(screen.getByLabelText("Email code")).toHaveValue("");
    expect(screen.getByLabelText("Email code")).toHaveAccessibleDescription(/Check all six digits/);
    expect(screen.getByRole("button", { name: "Confirm code" })).toBeEnabled();
  });
  it("honors server resend timestamps and rate-limit retry countdowns without auto retry", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date("2026-12-08T18:00:00Z"));
    const client = await signedOut();
    await pendingLogin(client, challenge("login", { resend_after: new Date(Date.now() + 60_000).toISOString() }));
    const resend = vi.spyOn(client, "resend").mockRejectedValue(new AccountError("Please wait.", 429, {}, undefined, 5));
    expect(screen.getByRole("button", { name: "Resend available in 60s" })).toBeDisabled();
    await act(async () => vi.advanceTimersByTime(60_000));
    await userEvent.click(screen.getByRole("button", { name: "Resend code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please wait.");
    expect(screen.getByRole("button", { name: "Resend available in 5s" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Confirm code" })).toBeDisabled();
    await act(async () => vi.advanceTimersByTime(5000));
    expect(screen.getByRole("button", { name: "Resend code" })).toBeEnabled();
    expect(resend).toHaveBeenCalledTimes(1);
  });
  it("cancels a login challenge, discards its form and does not verify anything", async () => {
    const client = await signedOut();
    await pendingLogin(client);
    const verify = vi.spyOn(client, "verify");
    await userEvent.type(screen.getByLabelText("Email code"), "012345");
    await userEvent.click(screen.getByRole("button", { name: "Cancel and return to sign in" }));
    expect(await screen.findByLabelText("Password")).toHaveValue("");
    expect(screen.queryByLabelText("Email code")).not.toBeInTheDocument();
    expect(verify).not.toHaveBeenCalled();
  });
  it("disables cancellation during final verification and ignores focus until it finishes", async () => {
    const client = await signedOut();
    await pendingLogin(client);
    const pending = deferred<{ purpose: "login"; user: Account }>();
    vi.spyOn(client, "verify").mockReturnValue(pending.promise);
    await code();
    expect(screen.getByRole("button", { name: "Cancel and return to sign in" })).toBeDisabled();
    fireEvent(window, new Event("focus"));
    expect(client.current).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
    await act(async () => pending.resolve({ purpose: "login", user: sam }));
    expect(await screen.findByText("Account ID")).toBeVisible();
  });
  it.each([true, false])("confirms the login-code preference change, initially enabled=%s", async enabled => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue({ ...sam, login_email_code_enabled: enabled });
    const pending = challenge("login_setting");
    const change = vi.spyOn(client, "changeLoginCode").mockResolvedValue(pending);
    vi.spyOn(client, "verify").mockResolvedValue({ purpose: "login_setting", user: { ...sam, login_email_code_enabled: !enabled } });
    render(<AccountScreen client={client} />);
    await userEvent.click(await screen.findByRole("button", { name: enabled ? "Disable login email codes" : "Enable login email codes" }));
    await userEvent.type(screen.getByLabelText("Current password"), " secret ");
    await userEvent.click(screen.getByRole("button", { name: "Request confirmation code" }));
    expect(change).toHaveBeenCalledWith(" secret ", !enabled);
    await screen.findByLabelText("Email code");
    expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
    await code();
    expect(await screen.findByRole("status")).toHaveTextContent("preference has been updated");
    expect(screen.getByRole("button", { name: enabled ? "Enable login email codes" : "Disable login email codes" })).toBeVisible();
  });
  it("cancels a security challenge by restoring the server preference, without changing it", async () => {
    const client = new AccountsClient();
    const current = vi.spyOn(client, "current").mockResolvedValue(sam);
    vi.spyOn(client, "changeLoginCode").mockResolvedValue(challenge("login_setting"));
    const verify = vi.spyOn(client, "verify");
    render(<AccountScreen client={client} />);
    await userEvent.click(await screen.findByRole("button", { name: "Disable login email codes" }));
    await userEvent.type(screen.getByLabelText("Current password"), "secret");
    await userEvent.click(screen.getByRole("button", { name: "Request confirmation code" }));
    await screen.findByLabelText("Email code");
    fireEvent(window, new Event("focus"));
    expect(current).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Cancel change" }));
    expect(await screen.findByRole("button", { name: "Disable login email codes" })).toBeVisible();
    expect(current).toHaveBeenCalledTimes(2);
    expect(verify).not.toHaveBeenCalled();
  });
  it("does not let an old restoration response overwrite an unfinished login", async () => {
    const old = deferred<Account>();
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockReturnValueOnce(old.promise).mockResolvedValueOnce(null);
    render(<AccountScreen client={client} />);
    fireEvent(window, new Event("focus"));
    await screen.findByLabelText("Password");
    await pendingLogin(client);
    await act(async () => old.resolve(sam));
    expect(screen.getByLabelText("Email code")).toBeVisible();
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
  });
  it("clears a failed setting password and still allows sign-out after a setting rate limit", async () => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue(sam);
    vi.spyOn(client, "changeLoginCode").mockRejectedValue(new AccountError("Please wait.", 429, {}, undefined, 3600));
    const logout = vi.spyOn(client, "logout").mockResolvedValue();
    render(<AccountScreen client={client} />);
    await userEvent.click(await screen.findByRole("button", { name: "Disable login email codes" }));
    await userEvent.type(screen.getByLabelText("Current password"), "secret");
    await userEvent.click(screen.getByRole("button", { name: "Request confirmation code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please wait.");
    expect(screen.getByLabelText("Current password")).toHaveValue("");
    await userEvent.click(screen.getByRole("button", { name: "Cancel change" }));
    const signOut = await screen.findByRole("button", { name: /Sign out/ });
    expect(signOut).toBeEnabled();
    await userEvent.click(signOut);
    expect(await screen.findByRole("status")).toHaveTextContent("You have signed out.");
    expect(logout).toHaveBeenCalledTimes(1);
  });
  it("drops the challenge on page reload and restores only server-authorized session state", async () => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue(null);
    const mounted = render(<AccountScreen client={client} />);
    await screen.findByLabelText("Password");
    await pendingLogin(client);
    mounted.unmount();
    render(<AccountScreen client={client} />);
    expect(await screen.findByLabelText("Password")).toHaveValue("");
    expect(screen.queryByLabelText("Email code")).not.toBeInTheDocument();
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
  });
  it("clears stale account details during revalidation, then displays only the new identity", async () => {
    const pending = deferred<Account | null>();
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValueOnce(sam).mockReturnValueOnce(pending.promise).mockResolvedValueOnce(null);
    render(<AccountScreen client={client} />);
    await screen.findByText(sam.email);
    fireEvent(window, new Event("focus"));
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
    await act(async () => pending.resolve(lee));
    expect(await screen.findByText(lee.email)).toBeVisible();
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Refresh account details" }));
    expect(await screen.findByLabelText("Password")).toBeVisible();
  });
  it("hides account details on sign-out failure and permits a confirmed retry without focus restoring them", async () => {
    const client = new AccountsClient();
    const current = vi.spyOn(client, "current").mockResolvedValue(sam);
    vi.spyOn(client, "logout").mockRejectedValueOnce(new AccountError("Security check failed.")).mockResolvedValueOnce();
    render(<AccountScreen client={client} />);
    await userEvent.click(await screen.findByRole("button", { name: /Sign out/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Security check failed");
    expect(screen.queryByText("Account ID")).not.toBeInTheDocument();
    fireEvent(window, new Event("focus"));
    expect(current).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Retry sign-out" }));
    expect(await screen.findByRole("status")).toHaveTextContent("You have signed out.");
  });
  it("offers retry after a restoration connection failure", async () => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockRejectedValueOnce(new AccountError("Cannot connect.")).mockResolvedValueOnce(null);
    render(<AccountScreen client={client} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot connect.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Password")).toBeVisible();
  });
});
