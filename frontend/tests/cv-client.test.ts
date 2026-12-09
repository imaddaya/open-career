import { describe, expect, it, vi } from "vitest";
import { AccountsClient } from "../lib/accounts";
import { CV_MAX_BYTES, cvFileErrors, type CvFile } from "../lib/cv";
const user = { id: 1, email: "sam@example.test", first_name: "Sam", last_name: "", email_verified: true, login_email_code_enabled: true };
const cv: CvFile = { id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", filename: "Synthetic.pdf", size: 3, uploaded_at: "2026-12-09T12:00:00Z" };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const file = () => new File(["pdf"], "Synthetic.pdf", { type: "application/pdf" });
const setup = (response: Response) => vi.fn<typeof fetch>().mockResolvedValueOnce(json({ user })).mockResolvedValueOnce(json({ csrfToken: "synthetic" })).mockResolvedValueOnce(response);
describe("private CV protocol", () => {
  it.each([["cv.pdf", 1, true], ["CV.PDF", CV_MAX_BYTES, true], ["cv.pdf", 0, false], ["cv.pdf", CV_MAX_BYTES + 1, false], ["cv.html", 5, false]])("validates %s, %i bytes", (name, size, valid) => expect(cvFileErrors({ name, size }).length === 0).toBe(valid));
  it("reads blank metadata without a mutation and discards extra storage properties", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(json({ user })).mockResolvedValueOnce(json({ user_id: 1, cv: null }));
    expect(await new AccountsClient(fetcher).getCv(1)).toEqual({ user_id: 1, cv: null });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/v1/accounts/me/", "/api/v1/applicants/me/cv/"]);
    expect(fetcher.mock.calls[1][1]).toMatchObject({ credentials: "same-origin", cache: "no-store" });
  });
  it.each([null, cv.id])("uploads one multipart file with the displayed version %s and expected identity", async version => {
    const next = { ...cv, id: "11111111-2222-4333-8444-555555555555", storage_path: "never expose" };
    const fetcher = setup(json({ user_id: 1, cv: next }, version ? 200 : 201));
    const result = await new AccountsClient(fetcher).uploadCv(1, version, file());
    expect(result.cv).not.toHaveProperty("storage_path");
    const [url, options] = fetcher.mock.calls[2];
    expect(url).toBe("/api/v1/applicants/me/cv/");
    expect(options).toMatchObject({ method: "PUT", credentials: "same-origin", cache: "no-store", headers: { "X-CSRFToken": "synthetic", "X-Open-Career-User": "1", "X-Open-Career-CV": version ?? "none" } });
    expect(new Headers(options?.headers).has("Content-Type")).toBe(false);
    expect(Array.from((options?.body as FormData).keys())).toEqual(["file"]);
    expect((options?.body as FormData).get("file")).toBeInstanceOf(File);
  });
  it("deletes only the displayed version, with no body", async () => {
    const fetcher = setup(json({ user_id: 1, cv: null }));
    expect(await new AccountsClient(fetcher).deleteCv(1, cv.id)).toEqual({ user_id: 1, cv: null });
    expect(fetcher.mock.calls[2][1]).toMatchObject({ method: "DELETE", headers: { "X-CSRFToken": "synthetic", "X-Open-Career-User": "1", "X-Open-Career-CV": cv.id } });
    expect(fetcher.mock.calls[2][1]?.body).toBeUndefined();
  });
  it.each([null, { ...user, id: 2 }, { ...user, email_verified: false }])("does not write after session mismatch %j", async account => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(account ? json({ user: account }) : json({}, 403));
    await expect(new AccountsClient(fetcher).uploadCv(1, null, file())).rejects.toMatchObject({ code: "session_required" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it.each([{ user_id: 2, cv }, { user_id: 1, cv: { ...cv, filename: "../private.pdf" } }, { user_id: 1, cv: { ...cv, size: CV_MAX_BYTES + 1 } }, { user_id: 1, cv: { ...cv, uploaded_at: "bad" } }, { user_id: 1 }])("rejects unsafe metadata %j", async data => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(json({ user })).mockResolvedValueOnce(json(data));
    await expect(new AccountsClient(fetcher).getCv(1)).rejects.toThrow();
  });
  it.each([[400, { file: ["Invalid PDF."] }, undefined], [413, { code: "cv_too_large" }, "cv_too_large"], [409, { code: "cv_conflict" }, "cv_conflict"], [503, { code: "cv_unavailable" }, "cv_unavailable"], [403, { detail: "CSRF verification failed." }, "csrf_failed"], [403, { detail: "Session required." }, "session_required"], [415, {}, undefined]])("does not replay a rejected upload %i", async (status, body, code) => {
    const fetcher = setup(json(body, status));
    await expect(new AccountsClient(fetcher).uploadCv(1, null, file())).rejects.toMatchObject({ status, code });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it("downloads the expected attachment privately without a CSRF bootstrap", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(json({ user })).mockResolvedValueOnce(new Response("pdf", { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": "attachment; filename=ignored.pdf", "X-Content-Type-Options": "nosniff" } }));
    expect((await new AccountsClient(fetcher).downloadCv(1, cv)).size).toBe(3);
    expect(fetcher.mock.calls[1]).toEqual(["/api/v1/applicants/me/cv/download/", expect.objectContaining({ headers: { "X-Open-Career-User": "1", "X-Open-Career-CV": cv.id }, credentials: "same-origin", cache: "no-store" })]);
  });
  it.each(["inline", "attachment"]) ("refuses inline/malformed download responses %s", async disposition => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(json({ user })).mockResolvedValueOnce(new Response("not a file", { headers: { "Content-Type": disposition === "inline" ? "application/pdf" : "application/octet-stream", "Content-Disposition": disposition, "X-Content-Type-Options": "nosniff" } }));
    await expect(new AccountsClient(fetcher).downloadCv(1, cv)).rejects.toThrow();
  });
  it("does not consume storage error JSON as a download", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(json({ user })).mockResolvedValueOnce(json({ code: "cv_unavailable", detail: "private path" }, 503));
    await expect(new AccountsClient(fetcher).downloadCv(1, cv)).rejects.toMatchObject({ code: "cv_unavailable", message: expect.not.stringContaining("private path") });
  });
});
