export const CV_MAX_BYTES = 5 * 1024 * 1024;
export type CvFile = { id: string; filename: string; size: number; uploaded_at: string };
export type PrivateCv = { user_id: number; cv: CvFile | null };
export function validCvVersion(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
}
export function cvFileErrors(file: Pick<File, "name" | "size"> | null): string[] {
  if (!file) return ["Choose a PDF file."];
  if (!/\.pdf$/i.test(file.name)) return ["Choose a file ending in .pdf."];
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > CV_MAX_BYTES) return ["Choose a PDF from 1 byte up to 5 MiB."];
  return [];
}
export function validCvMetadata(value: unknown): value is CvFile {
  if (!value || typeof value !== "object") return false;
  const cv = value as Record<string, unknown>;
  return validCvVersion(cv.id) && typeof cv.filename === "string" && cv.filename.length <= 120 &&
    /^[A-Za-z0-9 ._-]+\.pdf$/i.test(cv.filename) && typeof cv.size === "number" && Number.isSafeInteger(cv.size) && cv.size > 0 && cv.size <= CV_MAX_BYTES &&
    typeof cv.uploaded_at === "string" && /^\d{4}-\d\d-\d\dT/.test(cv.uploaded_at) && Number.isFinite(Date.parse(cv.uploaded_at));
}
