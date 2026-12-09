export const PROFILE_FIELDS = ["headline", "location", "about", "portfolio_url", "github_url"] as const;
export type ProfileField = typeof PROFILE_FIELDS[number];
export type ProfileFields = Record<ProfileField, string>;
export type ApplicantProfile = ProfileFields & { user_id: number; updated_at: string | null };
export type ProfilePatch = Partial<ProfileFields>;
export const PROFILE_LIMITS: Record<ProfileField, number> = { headline: 160, location: 160, about: 2000, portfolio_url: 2048, github_url: 2048 };

export function safeProfileUrl(value: string, field: "portfolio_url" | "github_url"): string | null {
  const text = value.trim();
  if (!text || /\s|\\/.test(text)) return null;
  const authority = text.match(/^https?:\/\/([^/?#]+)/i)?.[1];
  if (!authority || authority.includes("@")) return null;
  try {
    const url = new URL(text);
    if (!url.hostname || url.username || url.password || !["http:", "https:"].includes(url.protocol)) return null;
    if (field === "github_url" && (url.protocol !== "https:" || !["github.com", "www.github.com"].includes(url.hostname))) return null;
    return text;
  } catch { return null; }
}

export function profileValidation(input: ProfilePatch): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const name of PROFILE_FIELDS) {
    const value = input[name];
    if (value === undefined) continue;
    if (typeof value !== "string") { errors[name] = ["Enter text for this field."]; continue; }
    const text = value.trim();
    if (Array.from(text).length > PROFILE_LIMITS[name]) errors[name] = [`Use ${PROFILE_LIMITS[name].toLocaleString("en-US")} characters or fewer.`];
    else if ((name === "portfolio_url" || name === "github_url") && text && !safeProfileUrl(text, name)) {
      errors[name] = [name === "github_url" ? "Use an HTTPS link on github.com or www.github.com, without login credentials." : "Use an absolute HTTP or HTTPS link without login credentials."];
    }
  }
  return errors;
}

export function profileChanges(saved: ApplicantProfile, draft: ProfileFields): ProfilePatch {
  return Object.fromEntries(PROFILE_FIELDS.filter(name => saved[name] !== draft[name].trim()).map(name => [name, draft[name].trim()]));
}
