import { describe, expect, it, vi } from "vitest";
import { AccountError, AccountsClient, type Verification } from "../lib/accounts";

const verification: Verification = { id: "11111111-1111-4111-8111-111111111111", purpose: "password_reset", email: "sam@example.test", expires_at: "2026-12-08T18:30:00Z", resend_after: "2026-12-08T18:01:00Z" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const bootstrap = () => json({ csrfToken: "initial-token" });

describe("password recovery client contract", () => {
  it("requests a generic reset challenge with only email, same-origin cookies and no-store", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ verification }, 202));
    expect(await new AccountsClient(fetcher).forgotPassword(verification.email)).toEqual(verification);
    expect(fetcher.mock.calls[1]).toEqual(["/api/v1/auth/forgot-password/", expect.objectContaining({
      method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", "X-CSRFToken": "initial-token" }, body: JSON.stringify({ email: verification.email }),
    })]);
  });
  it.each([true, false])("accepts a completed reset with notification_sent=%s and never retries or signs in automatically", async sent => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ verification }, 202))
      .mockResolvedValueOnce(json({ reset: true, notification_sent: sent }))
      .mockResolvedValueOnce(json({ csrfToken: "fresh-token" }))
      .mockResolvedValueOnce(json({ verification: { ...verification, purpose: "login" } }, 202));
    const client = new AccountsClient(fetcher);
    const pending = await client.forgotPassword(verification.email);
    expect(await client.resetPassword(pending, "012345", " seven letters ")).toEqual({ reset: true, notification_sent: sent });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls[2]).toEqual(["/api/v1/auth/reset-password/", expect.objectContaining({ body: JSON.stringify({ verification_id: verification.id, code: "012345", password: " seven letters " }), cache: "no-store", credentials: "same-origin" })]);
    await client.login({ email: verification.email, password: " seven letters " });
    expect(fetcher.mock.calls[3][0]).toBe("/api/v1/auth/csrf/");
    expect(fetcher.mock.calls[4][1]).toMatchObject({ headers: { "X-CSRFToken": "fresh-token" } });
    expect(fetcher.mock.calls.some(([url]) => String(url).includes("verify-email"))).toBe(false);
  });
  it("rejects purpose confusion before sending any request", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const client = new AccountsClient(fetcher);
    await expect(client.verify(verification, "012345")).rejects.toBeInstanceOf(AccountError);
    await expect(client.resetPassword({ ...verification, purpose: "signup" }, "012345", " seven letters ")).rejects.toBeInstanceOf(AccountError);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([
    { reset: false, notification_sent: true }, { reset: true }, { reset: true, notification_sent: "true" }, { verified: true, purpose: "password_reset" },
  ])("rejects an incorrect reset result without retrying: %j", async body => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json(body));
    await expect(new AccountsClient(fetcher).resetPassword(verification, "012345", " seven letters ")).rejects.toBeInstanceOf(AccountError);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("rejects a forgot-password result with the wrong purpose or success status", async () => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap())
      .mockResolvedValueOnce(json({ verification: { ...verification, purpose: "signup" } }, 202))
      .mockResolvedValueOnce(json({ verification }, 200)));
    await expect(client.forgotPassword(verification.email)).rejects.toBeInstanceOf(AccountError);
    await expect(client.forgotPassword(verification.email)).rejects.toBeInstanceOf(AccountError);
  });
  it("resends a reset challenge and uses only the replacement ID for reset", async () => {
    const replacement = { ...verification, id: "22222222-2222-4222-8222-222222222222" };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ verification: replacement }, 202))
      .mockResolvedValueOnce(json({ reset: true, notification_sent: true }));
    const client = new AccountsClient(fetcher);
    await client.resetPassword(await client.resend(verification), "012345", " seven letters ");
    expect(fetcher.mock.calls[1][0]).toBe("/api/v1/auth/resend-email/");
    expect(fetcher.mock.calls[2][1]?.body).toBe(JSON.stringify({ verification_id: replacement.id, code: "012345", password: " seven letters " }));
  });
  it.each(["invalid_code", "code_expired", "code_locked"])("retains reset code error %s", async code => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(json({ detail: "Code rejected.", code }, 400)));
    await expect(client.resetPassword(verification, "012345", " seven letters ")).rejects.toMatchObject({ status: 400, code });
  });
  it("retains server password errors and rate-limit retry times", async () => {
    const client = new AccountsClient(vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap())
      .mockResolvedValueOnce(json({ password: ["Choose a different password."] }, 400))
      .mockResolvedValueOnce(json({ detail: "Wait.", retry_after: 60 }, 429)));
    await expect(client.resetPassword(verification, "012345", " seven letters ")).rejects.toMatchObject({ fields: { password: ["Choose a different password."] }, status: 400 });
    await expect(client.forgotPassword(verification.email)).rejects.toMatchObject({ status: 429, retryAfter: 60 });
  });
  it("handles request delivery failures and obtains a fresh CSRF token on deliberate reset retry", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(bootstrap())
      .mockResolvedValueOnce(json({ code: "email_unavailable" }, 503))
      .mockResolvedValueOnce(json({ detail: "CSRF verification failed." }, 403))
      .mockResolvedValueOnce(json({ csrfToken: "fresh-token" })).mockResolvedValueOnce(json({ reset: true, notification_sent: false }));
    const client = new AccountsClient(fetcher);
    await expect(client.forgotPassword(verification.email)).rejects.toMatchObject({ status: 503, code: "email_unavailable" });
    await expect(client.resetPassword(verification, "012345", " seven letters ")).rejects.toMatchObject({ code: "csrf_failed" });
    expect(fetcher).toHaveBeenCalledTimes(3);
    await client.resetPassword(verification, "012345", " seven letters ");
    expect(fetcher.mock.calls[4][1]).toMatchObject({ headers: { "X-CSRFToken": "fresh-token" } });
  });
});
