import { describe, expect, it, vi } from "vitest";
import { AccountError, AccountsClient } from "../lib/accounts";

const user = { id: 1, email: "sam@example.test", first_name: "Sam", last_name: "", email_verified: false };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const bootstrap = () => json({ csrfToken: "before-login" });

describe("account API contract", () => {
  it("bootstraps anonymous CSRF, preserves password whitespace, rotates the token and accepts empty logout", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(bootstrap())
      .mockResolvedValueOnce(json({ user }, 201))
      .mockResolvedValueOnce(json({ user, csrfToken: "after-login" }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const client = new AccountsClient(fetcher);
    await client.register({ email: user.email, password: "  pass phrase  " });
    expect(await client.login({ email: user.email, password: "  pass phrase  " })).toEqual(user);
    await client.logout();
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      "/api/v1/auth/csrf/", "/api/v1/auth/register/", "/api/v1/auth/login/", "/api/v1/auth/logout/",
    ]);
    for (const [, options] of fetcher.mock.calls) {
      expect(options).toMatchObject({ credentials: "same-origin", cache: "no-store" });
    }
    expect(fetcher.mock.calls[1][1]).toMatchObject({
      method: "POST", headers: { "Content-Type": "application/json", "X-CSRFToken": "before-login" },
      body: JSON.stringify({ email: user.email, password: "  pass phrase  " }),
    });
    expect(fetcher.mock.calls[3][1]).toMatchObject({ headers: { "X-CSRFToken": "after-login" } });
  });

  it("restores only the current account and treats anonymous me/403 as signed out", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(json({ user })).mockResolvedValueOnce(json({ detail: "Authentication credentials were not provided." }, 403));
    const client = new AccountsClient(fetcher);
    expect(await client.current()).toEqual(user);
    expect(await client.current()).toBeNull();
    expect(fetcher.mock.calls[0][0]).toBe("/api/v1/accounts/me/");
  });

  it("handles anonymous me/403 even when the error body is not JSON", async () => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValue(new Response("Forbidden", { status: 403 })));
    expect(await client.current()).toBeNull();
  });

  it.each([
    [{ email: ["Unable to register with this email."] }, "Please check the highlighted fields.", { email: ["Unable to register with this email."] }],
    [{ detail: "Invalid email or password." }, "Invalid email or password.", {}],
    [{ non_field_errors: ["Invalid request."] }, "Invalid request.", {}],
  ])("preserves field/general 400 errors: %j", async (body, message, fields) => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json(body, 400)));
    await expect(client.login({ email: user.email, password: "wrong" })).rejects.toMatchObject({ status: 400, message, fields });
  });

  it("does not treat a mutation CSRF failure as logout or silently retry a mutation", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(bootstrap())
      .mockResolvedValueOnce(json({ detail: "CSRF verification failed." }, 403))
      .mockResolvedValueOnce(json({ csrfToken: "refreshed" }))
      .mockResolvedValueOnce(json({ user, csrfToken: "rotated" }));
    const client = new AccountsClient(fetcher);
    await expect(client.login({ email: user.email, password: "secret" })).rejects.toMatchObject({ status: 403, message: expect.stringContaining("Security check failed") });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(await client.login({ email: user.email, password: "secret" })).toEqual(user);
    expect(fetcher.mock.calls[3][1]).toMatchObject({ headers: { "X-CSRFToken": "refreshed" } });
  });

  it("discards a pre-login token when the login response has no replacement", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap())
      .mockResolvedValueOnce(json({ user })).mockResolvedValueOnce(json({ csrfToken: "fresh" }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const client = new AccountsClient(fetcher);
    await client.login({ email: user.email, password: "secret" });
    await client.logout();
    expect(fetcher.mock.calls[2][0]).toBe("/api/v1/auth/csrf/");
    expect(fetcher.mock.calls[3][1]).toMatchObject({ headers: { "X-CSRFToken": "fresh" } });
  });

  it("reports network failures without exposing their contents", async () => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockRejectedValue(new Error("private internals")));
    await expect(client.current()).rejects.toMatchObject({ status: 0, message: expect.stringContaining("Cannot connect") });
  });

  it("reports non-JSON service errors and rejects invalid successful account responses", async () => {
    const client = new AccountsClient(vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("upstream unavailable", { status: 502 }))
      .mockResolvedValueOnce(json({ user: { email: user.email } })));
    await expect(client.current()).rejects.toMatchObject({ status: 502 });
    await expect(client.current()).rejects.toBeInstanceOf(AccountError);
  });
});
