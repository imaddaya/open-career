import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import AccountScreen from "../app/account-screen";
import { AccountError, AccountsClient } from "../lib/accounts";

const user = { id: 1, email: "sam@example.test", first_name: "Sam", last_name: "", email_verified: true, login_email_code_enabled: true };
const verification = { id: "11111111-1111-4111-8111-111111111111", purpose: "signup" as const, email: user.email, expires_at: new Date(Date.now() + 1800_000).toISOString(), resend_after: new Date(Date.now() + 60_000).toISOString() };

async function signup() {
  const client = new AccountsClient();
  vi.spyOn(client, "current").mockResolvedValue(null);
  const register = vi.spyOn(client, "register").mockResolvedValue(verification);
  render(<AccountScreen client={client} />);
  await userEvent.click(await screen.findByRole("button", { name: "Create an account" }));
  await userEvent.type(screen.getByLabelText("Email address"), user.email);
  return { client, register, password: screen.getByLabelText("Password") as HTMLInputElement };
}

describe("visible signup password requirements", () => {
  it("associates the visible rules with signup input, without composition rules or paste restrictions", async () => {
    const { password } = await signup();
    expect(screen.getByText("Use 15–128 characters.")).toBeVisible();
    expect(password).toHaveAccessibleDescription(/Signup password requirements:.*15–128 characters.*Spaces and passphrases.*No required mix of uppercase letters, numbers, or symbols.*common, all numbers, or similar to your name or email.*checks run when you submit/);
    expect(password).toHaveAttribute("minlength", "15");
    expect(password).toHaveAttribute("maxlength", "128");
    expect(password).toHaveAttribute("autocomplete", "new-password");
    expect(password).not.toHaveAttribute("pattern");
    const keyboard = userEvent.setup();
    await keyboard.click(password);
    await keyboard.paste(" seven letters ");
    expect(password).toHaveValue(" seven letters ");
  });

  it.each([14, 129])("blocks programmatic signup submission at %i characters without contacting the client", async length => {
    const { register, password } = await signup();
    fireEvent.change(password, { target: { value: "a".repeat(length) } });
    // JSDOM does not fully implement native minlength validation; exercise the submit guard too.
    fireEvent.submit(password.closest("form")!);
    expect(await screen.findByRole("alert")).toHaveFocus();
    expect(password).toHaveAccessibleDescription(/Use 15–128 characters for your signup password/);
    expect(password).toHaveAttribute("aria-invalid", "true");
    expect(password).toHaveValue("");
    expect(register).not.toHaveBeenCalled();
  });

  it.each([[15, " seven letters "], [128, ` ${"a".repeat(126)} `]] as const)("allows a %i-character boundary passphrase with whitespace unchanged", async (length, value) => {
    expect(Array.from(value)).toHaveLength(length);
    const { register, password } = await signup();
    fireEvent.change(password, { target: { value } });
    await userEvent.click(screen.getByRole("button", { name: "Request signup code" }));
    await screen.findByRole("heading", { name: "Confirm your email" });
    expect(register).toHaveBeenCalledWith(expect.objectContaining({ password: value }));
    expect(password).toHaveValue("");
  });

  it.each(["This password is too common.", "This password is entirely numeric.", "The password is too similar to the email address."])("shows authoritative server password error: %s", async message => {
    const { register, password } = await signup();
    register.mockRejectedValue(new AccountError("Please check the highlighted fields.", 400, { password: [message] }));
    fireEvent.change(password, { target: { value: "a sufficiently long phrase" } });
    await userEvent.click(screen.getByRole("button", { name: "Request signup code" }));
    expect(await screen.findByText(message)).toBeVisible();
    expect(password).toHaveAccessibleDescription(expect.stringContaining(message));
    expect(password).toHaveAccessibleDescription(/Signup password requirements/);
    expect(password).toHaveValue("");
  });

  it("keeps shorter existing login passwords, whitespace and autofill working", async () => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue(null);
    const login = vi.spyOn(client, "login").mockResolvedValue({ kind: "authenticated", user });
    render(<AccountScreen client={client} />);
    const password = await screen.findByLabelText("Password");
    expect(password).not.toHaveAttribute("minlength");
    expect(password).toHaveAttribute("maxlength", "128");
    expect(password).toHaveAttribute("autocomplete", "current-password");
    expect(screen.queryByText("Signup password requirements:")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email address"), user.email);
    await userEvent.type(password, " short ");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Account ID")).toBeVisible();
    expect(login).toHaveBeenCalledWith({ email: user.email, password: " short " });
    expect(password).toHaveValue("");
  });

  it("keeps shorter existing security-setting passwords working", async () => {
    const client = new AccountsClient();
    vi.spyOn(client, "current").mockResolvedValue(user);
    const change = vi.spyOn(client, "changeLoginCode").mockResolvedValue({ ...verification, purpose: "login_setting" });
    render(<AccountScreen client={client} />);
    await userEvent.click(await screen.findByRole("button", { name: "Disable login email codes" }));
    const password = screen.getByLabelText("Current password");
    expect(password).not.toHaveAttribute("minlength");
    expect(password).toHaveAttribute("autocomplete", "current-password");
    await userEvent.type(password, " short ");
    await userEvent.click(screen.getByRole("button", { name: "Request confirmation code" }));
    await screen.findByLabelText("Email code");
    expect(change).toHaveBeenCalledWith(" short ", false);
    expect(password).toHaveValue("");
  });
});
