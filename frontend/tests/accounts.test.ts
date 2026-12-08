import { describe, expect, it, vi } from "vitest";
import { AccountError, AccountsClient, type Purpose, type Verification } from "../lib/accounts";

const user = { id: 1, email: "sam@example.test", first_name: "Sam", last_name: "", email_verified: true, login_email_code_enabled: true };
const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const bootstrap = () => json({ csrfToken: "before-login" });
const challenge = (purpose: Purpose = "signup", id = "11111111-1111-4111-8111-111111111111"): Verification => ({ id, purpose, email: user.email, expires_at: "2026-12-08T18:30:00Z", resend_after: "2026-12-08T18:01:00Z" });
const credentials = { email: user.email, password: "  pass phrase  " };

describe("email verification API v2", () => {
  it("requests signup verification without treating it as a session, preserves password whitespace and relative uncached cookies", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ verification: challenge() }, 201));
    const client = new AccountsClient(fetcher);
    expect(await client.register(credentials)).toEqual(challenge());
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/v1/auth/csrf/", "/api/v1/auth/register/"]);
    for (const [, options] of fetcher.mock.calls) expect(options).toMatchObject({ credentials: "same-origin", cache: "no-store" });
    expect(fetcher.mock.calls[1][1]).toMatchObject({ method: "POST", body: JSON.stringify(credentials), headers: { "Content-Type": "application/json", "X-CSRFToken": "before-login" } });
  });
  it("verifies signup with leading-zero code and no sign-in or CSRF replacement", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap())
      .mockResolvedValueOnce(json({ verified: true, purpose: "signup" }))
      .mockResolvedValueOnce(json({ verification: challenge("login") }, 202));
    const client = new AccountsClient(fetcher);
    expect(await client.verify(challenge(), "012345")).toEqual({ purpose: "signup" });
    expect(fetcher.mock.calls[1]).toEqual(["/api/v1/auth/verify-email/", expect.objectContaining({ body: JSON.stringify({ verification_id: challenge().id, code: "012345" }) })]);
    expect(await client.login(credentials)).toEqual({ kind: "verification", verification: challenge("login") });
    expect(fetcher.mock.calls[2][1]).toMatchObject({ headers: { "X-CSRFToken": "before-login" } });
  });
  it("does not expose a user from login 202; final verify rotates CSRF before empty logout", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap())
      .mockResolvedValueOnce(json({ verification: challenge("login"), user }, 202))
      .mockResolvedValueOnce(json({ verified: true, purpose: "login", user, csrfToken: "rotated" }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const client = new AccountsClient(fetcher);
    expect(await client.login(credentials)).toEqual({ kind: "verification", verification: challenge("login") });
    expect(await client.verify(challenge("login"), "012345")).toEqual({ purpose: "login", user });
    await client.logout();
    expect(fetcher.mock.calls[3][1]).toMatchObject({ headers: { "X-CSRFToken": "rotated" } });
  });
  it("supports direct verified login with codes disabled and fetches CSRF again if replacement is absent", async () => {
    const directUser = { ...user, login_email_code_enabled: false };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ user: directUser }))
      .mockResolvedValueOnce(json({ csrfToken: "fresh" })).mockResolvedValueOnce(new Response(null, { status: 204 }));
    const client = new AccountsClient(fetcher);
    expect(await client.login(credentials)).toEqual({ kind: "authenticated", user: directUser });
    await client.logout();
    expect(fetcher.mock.calls[2][0]).toBe("/api/v1/auth/csrf/");
    expect(fetcher.mock.calls[3][1]).toMatchObject({ headers: { "X-CSRFToken": "fresh" } });
  });
  it("uses the replacement challenge ID for later verification", async () => {
    const replacement = challenge("signup", "22222222-2222-4222-8222-222222222222");
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ verification: replacement }, 202))
      .mockResolvedValueOnce(json({ verified: true, purpose: "signup" }));
    const client = new AccountsClient(fetcher);
    const latest = await client.resend(challenge());
    await client.verify(latest, "001234");
    expect(fetcher.mock.calls[1][1]?.body).toBe(JSON.stringify({ verification_id: challenge().id }));
    expect(fetcher.mock.calls[2][1]?.body).toBe(JSON.stringify({ verification_id: replacement.id, code: "001234" }));
  });
  it("requests the setting change with password and boolean, updates only from confirmation and keeps current CSRF", async () => {
    const changed = { ...user, login_email_code_enabled: false };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ verification: challenge("login_setting") }, 202))
      .mockResolvedValueOnce(json({ verified: true, purpose: "login_setting", user: changed }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const client = new AccountsClient(fetcher);
    const pending = await client.changeLoginCode(" password ", false);
    expect(fetcher.mock.calls[1]).toEqual(["/api/v1/accounts/login-email-code/", expect.objectContaining({ body: JSON.stringify({ password: " password ", enabled: false }) })]);
    expect(await client.verify(pending, "012345")).toEqual({ purpose: "login_setting", user: changed });
    await client.logout();
    expect(fetcher.mock.calls[3][1]).toMatchObject({ headers: { "X-CSRFToken": "before-login" } });
  });
  it.each(["invalid_code", "code_expired", "code_locked"])("preserves server code error %s", async code => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ detail: "Code rejected.", code }, 400)));
    await expect(client.verify(challenge(), "999999")).rejects.toMatchObject({ status: 400, code, message: "Code rejected." });
  });
  it.each([
    [{ email: ["Enter a valid email address."] }, { email: ["Enter a valid email address."] }, "Please check the highlighted fields."],
    [{ detail: "Invalid email or password." }, {}, "Invalid email or password."],
    [{ non_field_errors: ["Invalid request."] }, {}, "Invalid request."],
  ])("preserves 400 field/general errors %j", async (body, fields, message) => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json(body, 400)));
    await expect(client.login(credentials)).rejects.toMatchObject({ status: 400, fields, message });
  });
  it("reads retry_after or Retry-After and never automatically repeats a limited mutation", async () => {
    for (const body of [{ detail: "Wait.", retry_after: 42 }, { detail: "Wait." }]) {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json(body, 429, { "Retry-After": "42" }));
      await expect(new AccountsClient(fetcher).resend(challenge())).rejects.toMatchObject({ status: 429, retryAfter: 42 });
      expect(fetcher).toHaveBeenCalledTimes(2);
    }
  });
  it("reports delivery failure without claiming a code was sent", async () => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ detail: "private provider internals", code: "email_unavailable" }, 503)));
    await expect(client.resend(challenge())).rejects.toMatchObject({ status: 503, code: "email_unavailable", message: "Email delivery was not confirmed. Please try again." });
  });
  it("refreshes CSRF on deliberate retry and distinguishes missing session from CSRF failure", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ detail: "CSRF verification failed." }, 403))
      .mockResolvedValueOnce(json({ csrfToken: "fresh" })).mockResolvedValueOnce(json({ detail: "Not authenticated." }, 403));
    const client = new AccountsClient(fetcher);
    await expect(client.login(credentials)).rejects.toMatchObject({ code: "csrf_failed" });
    expect(fetcher).toHaveBeenCalledTimes(2);
    await expect(client.changeLoginCode("secret", false)).rejects.toMatchObject({ code: "session_required" });
    expect(fetcher.mock.calls[3][1]).toMatchObject({ headers: { "X-CSRFToken": "fresh" } });
  });
  it("restores me, maps anonymous non-JSON 403 to no session and redacts network/server failures", async () => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValueOnce(json({ user }))
      .mockResolvedValueOnce(new Response("Forbidden", { status: 403 })).mockRejectedValueOnce(new Error("private internals"))
      .mockResolvedValueOnce(json({ detail: "private server details" }, 500)));
    expect(await client.current()).toEqual(user);
    expect(await client.current()).toBeNull();
    await expect(client.current()).rejects.toMatchObject({ message: expect.stringContaining("Cannot connect") });
    await expect(client.current()).rejects.toMatchObject({ message: "The account service is unavailable. Please try again." });
  });
  it("rejects incomplete accounts, mismatched purposes and malformed challenge timestamps", async () => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValueOnce(json({ user: { email: user.email } }))
      .mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ verification: challenge("login") }, 201))
      .mockResolvedValueOnce(json({ verification: { ...challenge(), expires_at: "invalid" } }, 201))
      .mockResolvedValueOnce(json({ verified: true, purpose: "login", user })));
    await expect(client.current()).rejects.toBeInstanceOf(AccountError);
    await expect(client.register(credentials)).rejects.toBeInstanceOf(AccountError);
    await expect(client.register(credentials)).rejects.toBeInstanceOf(AccountError);
    await expect(client.verify(challenge(), "012345")).rejects.toBeInstanceOf(AccountError);
  });
});
