import { describe, expect, it, vi } from "vitest";
import { AccountError, AccountsClient } from "../lib/accounts";
import { profileChanges, profileValidation, safeProfileUrl, type ApplicantProfile, type ProfilePatch } from "../lib/profile";

const user = { id: 1, email: "sam@example.test", first_name: "Sam", last_name: "", email_verified: true, login_email_code_enabled: true };
const blank: ApplicantProfile = { user_id: 1, headline: "", location: "", about: "", portfolio_url: "", github_url: "", updated_at: null };
const saved = { ...blank, headline: "Engineer", about: "First paragraph.\n\nSecond paragraph.", portfolio_url: "https://example.test/work", github_url: "https://github.com/synthetic-example", updated_at: "2026-12-08T18:00:00Z" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const me = () => json({ user });
const csrf = (token = "initial") => json({ csrfToken: token });

describe("private profile client and field validation", () => {
  it("checks current identity and reads a blank profile without a mutation or target ID", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(me()).mockResolvedValueOnce(json({ profile: blank }));
    expect(await new AccountsClient(fetcher).getProfile(1)).toEqual(blank);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/v1/accounts/me/", "/api/v1/applicants/me/"]);
    for (const [, options] of fetcher.mock.calls) {
      expect(options).toMatchObject({ credentials: "same-origin", cache: "no-store" });
      expect(options?.method).toBeUndefined(); expect(options?.body).toBeUndefined();
    }
  });
  it("sends partial PATCH/explicit clear only, with CSRF and no owner/timestamp fields", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(me()).mockResolvedValueOnce(csrf()).mockResolvedValueOnce(json({ profile: { ...saved, headline: "", location: "Cairo" } }));
    const result = await new AccountsClient(fetcher).updateProfile(1, { headline: "", location: "Cairo" });
    expect(result.about).toBe(saved.about);
    expect(fetcher.mock.calls[2]).toEqual(["/api/v1/applicants/me/", expect.objectContaining({
      method: "PATCH", cache: "no-store", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRFToken": "initial", "X-Open-Career-User": "1" }, body: JSON.stringify({ headline: "", location: "Cairo" }),
    })]);
  });
  it.each([null, { ...user, id: 2 }, { ...user, email_verified: false }])("refuses a read/write when current identity is missing, changed or unverified: %j", async current => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => current ? json({ user: current }) : json({ detail: "Not authenticated." }, 403));
    const client = new AccountsClient(fetcher);
    await expect(client.getProfile(1)).rejects.toMatchObject({ status: 403, code: "session_required" });
    await expect(client.updateProfile(1, { headline: "Changed" })).rejects.toMatchObject({ status: 403, code: "session_required" });
    expect(fetcher.mock.calls.every(([url]) => url === "/api/v1/accounts/me/")).toBe(true);
  });
  it("rejects wrong-owner GET and PATCH responses instead of returning private fields", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(me()).mockResolvedValueOnce(json({ profile: { ...saved, user_id: 2 } }))
      .mockResolvedValueOnce(me()).mockResolvedValueOnce(csrf()).mockResolvedValueOnce(json({ profile: { ...saved, user_id: 2 } }));
    const client = new AccountsClient(fetcher);
    await expect(client.getProfile(1)).rejects.toMatchObject({ code: "owner_mismatch" });
    await expect(client.updateProfile(1, { headline: "Own change" })).rejects.toMatchObject({ code: "owner_mismatch" });
  });
  it("keeps the displayed identity precondition on PATCH when the server rejects a cross-tab session switch", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(me()).mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(json({ detail: "Session no longer matches." }, 403));
    const client = new AccountsClient(fetcher);
    await expect(client.updateProfile(1, { headline: "A's draft" })).rejects.toMatchObject({ status: 403, code: "session_required" });
    expect(fetcher.mock.calls[2][1]).toMatchObject({ headers: { "X-Open-Career-User": "1" }, body: JSON.stringify({ headline: "A's draft" }) });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it("does not add the profile owner precondition to ordinary authentication mutations", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(csrf()).mockResolvedValueOnce(new Response(null, { status: 204 }));
    await new AccountsClient(fetcher).logout();
    expect(fetcher.mock.calls[1][1]?.headers).toEqual({ "Content-Type": "application/json", "X-CSRFToken": "initial" });
  });
  it.each([{}, { user_id: 2 }, { updated_at: null }, { email: "other@example.test" }, { is_staff: true }, { headline: null }, { about: 1 }, { location: false }, { github_url: [] }, { headline: undefined }])("rejects empty/forbidden/non-string input before any request: %j", async patch => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(new AccountsClient(fetcher).updateProfile(1, patch as unknown as ProfilePatch)).rejects.toBeInstanceOf(AccountError);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("preserves field errors and refreshes CSRF only on a deliberate retry", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(me()).mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(json({ headline: ["Use a shorter headline."] }, 400))
      .mockResolvedValueOnce(me()).mockResolvedValueOnce(json({ detail: "CSRF verification failed." }, 403))
      .mockResolvedValueOnce(me()).mockResolvedValueOnce(csrf("fresh")).mockResolvedValueOnce(json({ profile: saved }));
    const client = new AccountsClient(fetcher);
    await expect(client.updateProfile(1, { headline: "Own change" })).rejects.toMatchObject({ fields: { headline: ["Use a shorter headline."] }, status: 400 });
    await expect(client.updateProfile(1, { headline: "Own change" })).rejects.toMatchObject({ code: "csrf_failed" });
    expect(fetcher).toHaveBeenCalledTimes(5);
    await client.updateProfile(1, { headline: "Own change" });
    expect(fetcher.mock.calls[7][1]).toMatchObject({ headers: { "X-CSRFToken": "fresh" } });
  });
  it("handles lost profile permission, server/non-JSON/network failures without a retry", async () => {
    for (const response of [json({ detail: "Not authenticated." }, 403), new Response("Unavailable", { status: 503 })]) {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(me()).mockResolvedValueOnce(response);
      await expect(new AccountsClient(fetcher).getProfile(1)).rejects.toBeInstanceOf(AccountError);
      expect(fetcher).toHaveBeenCalledTimes(2);
    }
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("private network details"));
    await expect(new AccountsClient(fetcher).getProfile(1)).rejects.toMatchObject({ message: expect.stringContaining("Cannot connect") });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it.each([{ headline: null }, { about: "a".repeat(2001) }, { github_url: "https://github.com.evil.test/user" }, { portfolio_url: "javascript:alert(1)" }, { updated_at: "not a time" }])("rejects invalid response fields/timestamp: %j", async changes => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(me()).mockResolvedValueOnce(json({ profile: { ...blank, ...changes } }));
    await expect(new AccountsClient(fetcher).getProfile(1)).rejects.toBeInstanceOf(AccountError);
  });
  it.each([
    ["headline", 160], ["location", 160], ["about", 2000],
  ] as const)("accepts the %s limit and rejects the next character", (field, limit) => {
    expect(profileValidation({ [field]: "a".repeat(limit) })).toEqual({});
    expect(profileValidation({ [field]: "a".repeat(limit + 1) })).toHaveProperty(field);
  });
  it("trims only surrounding whitespace, preserves paragraphs, omits unchanged fields and includes clears", () => {
    expect(profileChanges(saved, { ...saved, headline: " ", about: "  First paragraph.\n\nUpdated paragraph.  " })).toEqual({ headline: "", about: "First paragraph.\n\nUpdated paragraph." });
    expect(profileChanges(blank, { ...blank, headline: "  " })).toEqual({});
  });
  it.each(["javascript:alert(1)", "data:text/html,hello", "ftp://example.test", "https://user:pass@example.test", "https://@example.test", "https://example.test\\path", "not a URL"])("rejects unsafe portfolio URL %s without fetching it", value => {
    expect(safeProfileUrl(value, "portfolio_url")).toBeNull();
    expect(profileValidation({ portfolio_url: value })).toHaveProperty("portfolio_url");
  });
  it.each(["http://github.com/user", "https://github.com.evil.test/user", "https://evil.test/github.com", "https://user@github.com", "https://github.com./user"])("rejects GitHub scheme/credentials/lookalike %s", value => {
    expect(safeProfileUrl(value, "github_url")).toBeNull();
  });
  it("accepts blank/valid links and never requests linked content", async () => {
    expect(profileValidation({ portfolio_url: "", github_url: "" })).toEqual({});
    expect(safeProfileUrl("http://example.test/path", "portfolio_url")).toBe("http://example.test/path");
    expect(safeProfileUrl("https://www.github.com/user/repo", "github_url")).toBe("https://www.github.com/user/repo");
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(me()).mockResolvedValueOnce(json({ profile: saved }));
    await new AccountsClient(fetcher).getProfile(1);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/v1/accounts/me/", "/api/v1/applicants/me/"]);
  });
});
