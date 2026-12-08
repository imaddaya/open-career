import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import AccountScreen from "../app/account-screen";
import { AccountError, AccountsClient } from "../lib/accounts";

const sam = { id: 1, email: "sam@example.test", first_name: "Sam", last_name: "", email_verified: false };
const lee = { ...sam, id: 2, email: "lee@example.test", first_name: "Lee" };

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

async function fillLogin(password = "  pass phrase  ") {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email address"), sam.email);
  await user.type(screen.getByLabelText("Password"), password);
  return user;
}

describe("personal account interface", () => {
  it("hides account content while restoring a session and truthfully shows returned fields", async () => {
    const pending = deferred<typeof sam>();
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockReturnValue(pending.promise);
    render(<AccountScreen client={client} />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking your session");
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    await act(async () => pending.resolve(sam));
    expect(await screen.findByText(sam.email)).toBeVisible();
    expect(screen.getByText("Email not verified")).toBeVisible();
    expect(screen.getByText("Email verification is not available yet.")).toBeVisible();
    expect(screen.getByText("Not provided")).toBeVisible();
  });

  it("registers optional names, preserves whitespace and requires explicit login", async () => {
    const client = await signedOut();
    const register = vi.spyOn(client, "register").mockResolvedValue();
    const login = vi.spyOn(client, "login").mockResolvedValue(sam);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Create an account" }));
    await user.type(screen.getByLabelText("First name", { exact: false }), "Sam");
    await fillLogin();
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(register).toHaveBeenCalledWith({ email: sam.email, password: "  pass phrase  ", first_name: "Sam", last_name: "" });
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Account created. Sign in");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(login).not.toHaveBeenCalled();
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
  });

  it("blocks duplicate submissions, signs in and clears the password form", async () => {
    const client = await signedOut();
    const pending = deferred<typeof sam>();
    const login = vi.spyOn(client, "login").mockReturnValue(pending.promise);
    const user = await fillLogin();
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
    fireEvent.submit(screen.getByLabelText("Password").closest("form")!);
    expect(login).toHaveBeenCalledTimes(1);
    expect(login).toHaveBeenCalledWith({ email: sam.email, password: "  pass phrase  " });
    await act(async () => pending.resolve(sam));
    expect(await screen.findByText(sam.email)).toBeVisible();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  });

  it("shows associated field errors and focuses the general error summary", async () => {
    const client = await signedOut();
    vi.spyOn(client, "login").mockRejectedValue(new AccountError("Please check the highlighted fields.", 400, { email: ["Enter a valid email address."] }));
    const user = await fillLogin();
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveFocus();
    expect(screen.getByLabelText("Email address")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email address")).toHaveAccessibleDescription("Enter a valid email address.");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it.each(["Invalid email or password.", "Cannot connect to the account service.", "Security check failed. Please submit again."])("shows a retryable sign-in failure: %s", async message => {
    const client = await signedOut();
    vi.spyOn(client, "login").mockRejectedValue(new AccountError(message));
    const user = await fillLogin();
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("clears stale private content during revalidation and after a lost session", async () => {
    const client = new AccountsClient();
    const pending = deferred<null>();
    vi.spyOn(client, "current").mockResolvedValueOnce(sam).mockReturnValueOnce(pending.promise);
    render(<AccountScreen client={client} />);
    await screen.findByText(sam.email);
    await userEvent.click(screen.getByRole("button", { name: "Refresh account details" }));
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
    await act(async () => pending.resolve(null));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeVisible();
  });

  it("rechecks the identity on window focus without retaining the previous account", async () => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValueOnce(sam).mockResolvedValueOnce(lee);
    render(<AccountScreen client={client} />);
    await screen.findByText(sam.email);
    fireEvent(window, new Event("focus"));
    expect(await screen.findByText(lee.email)).toBeVisible();
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
  });

  it("does not let an older session response overwrite a newer identity", async () => {
    const old = deferred<typeof sam>();
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockReturnValueOnce(old.promise).mockResolvedValueOnce(lee);
    render(<AccountScreen client={client} />);
    fireEvent(window, new Event("focus"));
    await screen.findByText(lee.email);
    await act(async () => old.resolve(sam));
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
    expect(screen.getByText(lee.email)).toBeVisible();
  });

  it("clears private details immediately on logout and confirms successful sign-out", async () => {
    const pending = deferred<void>();
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue(sam);
    const logout = vi.spyOn(client, "logout").mockReturnValue(pending.promise);
    render(<AccountScreen client={client} />);
    await screen.findByText(sam.email);
    await userEvent.click(screen.getByRole("button", { name: /Sign out/ }));
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
    expect(logout).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve());
    expect(await screen.findByRole("status")).toHaveTextContent("You have signed out.");
  });

  it("keeps private content hidden after failed logout and allows a deliberate retry", async () => {
    const client = new AccountsClient();
    const current = vi.spyOn(client, "current").mockResolvedValue(sam);
    vi.spyOn(client, "logout").mockRejectedValueOnce(new AccountError("Security check failed.", 403)).mockResolvedValueOnce();
    render(<AccountScreen client={client} />);
    await screen.findByText(sam.email);
    await userEvent.click(screen.getByRole("button", { name: /Sign out/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Security check failed.");
    expect(screen.queryByText(sam.email)).not.toBeInTheDocument();
    fireEvent(window, new Event("focus"));
    expect(current).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Retry sign-out" }));
    expect(await screen.findByRole("status")).toHaveTextContent("You have signed out.");
  });

  it("offers session restoration retry after a connection failure", async () => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockRejectedValueOnce(new AccountError("Cannot connect.")).mockResolvedValueOnce(null);
    render(<AccountScreen client={client} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot connect.");
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByLabelText("Password")).toBeVisible());
  });
});
