export type Account = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  email_verified: boolean;
  login_email_code_enabled: boolean;
};
export type Purpose = "signup" | "login" | "login_setting" | "password_reset";
export type Verification = {
  id: string; purpose: Purpose; email: string; expires_at: string; resend_after: string;
};
export type Registration = { email: string; password: string; first_name?: string; last_name?: string };
export type LoginResult = { kind: "authenticated"; user: Account } | { kind: "verification"; verification: Verification };
export type VerifyResult = { purpose: "signup" } | { purpose: "login" | "login_setting"; user: Account };

export class AccountError extends Error {
  constructor(
    message: string,
    public readonly status = 0,
    public readonly fields: Record<string, string[]> = {},
    public readonly code?: string,
    public readonly retryAfter = 0,
  ) { super(message); this.name = "AccountError"; }
}

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}
function unexpected(): never {
  throw new AccountError("The account service returned an unexpected response. Please try again.");
}
function readAccount(value: unknown): Account {
  const user = object(value);
  if (typeof user.id !== "number" || typeof user.email !== "string" ||
    typeof user.first_name !== "string" || typeof user.last_name !== "string" ||
    typeof user.email_verified !== "boolean" || typeof user.login_email_code_enabled !== "boolean") unexpected();
  return {
    id: user.id as number, email: user.email as string, first_name: user.first_name as string,
    last_name: user.last_name as string, email_verified: user.email_verified as boolean,
    login_email_code_enabled: user.login_email_code_enabled as boolean,
  };
}
function readVerification(value: unknown, purpose: Purpose): Verification {
  const challenge = object(value);
  if (typeof challenge.id !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(challenge.id) ||
    challenge.purpose !== purpose || typeof challenge.email !== "string" ||
    typeof challenge.expires_at !== "string" || !Number.isFinite(Date.parse(challenge.expires_at)) ||
    typeof challenge.resend_after !== "string" || !Number.isFinite(Date.parse(challenge.resend_after))) unexpected();
  return {
    id: challenge.id as string, purpose, email: challenge.email as string,
    expires_at: challenge.expires_at as string, resend_after: challenge.resend_after as string,
  };
}

// One client per screen. Passwords/codes are request arguments, tokens stay in memory.
export class AccountsClient {
  private csrfToken: string | null = null;
  constructor(private readonly fetcher: typeof fetch = (...args) => fetch(...args)) {}

  private async request(path: string, init: RequestInit = {}) {
    let response: Response;
    try {
      response = await this.fetcher(`/api/v1/${path}/`, { ...init, credentials: "same-origin", cache: "no-store" });
    } catch {
      throw new AccountError("Cannot connect to the account service. Check your connection and try again.");
    }
    let data: Record<string, unknown> = {};
    if (response.status !== 204) {
      try { data = object(await response.json()); } catch {
        if (response.ok) unexpected();
      }
    }
    if (!response.ok) {
      const fields: Record<string, string[]> = {};
      for (const name of ["email", "password", "first_name", "last_name", "code"]) {
        const messages = data[name];
        if (Array.isArray(messages) && messages.every(item => typeof item === "string")) fields[name] = messages;
      }
      const code = typeof data.code === "string" ? data.code : undefined;
      const retry = Number(data.retry_after ?? response.headers.get("Retry-After") ?? 0);
      const retryAfter = Number.isInteger(retry) && retry > 0 ? retry : 0;
      if (response.status === 403 && init.method === "POST") {
        this.csrfToken = null;
        if (typeof data.detail === "string" && /csrf/i.test(data.detail)) {
          throw new AccountError("Security check failed. Please submit again to refresh your security token. If it continues, reload this page.", 403, fields, "csrf_failed");
        }
        throw new AccountError("Your session could not authorize this request. Cancel and sign in again if needed.", 403, fields, "session_required");
      }
      const general = code === "email_unavailable" ? "Email delivery was not confirmed. Please try again." :
        response.status >= 500 ? "The account service is unavailable. Please try again." :
        typeof data.detail === "string" ? data.detail : Array.isArray(data.non_field_errors) ?
          data.non_field_errors.filter(item => typeof item === "string").join(" ") : "";
      throw new AccountError(general || (Object.keys(fields).length ? "Please check the highlighted fields." : "The request could not be completed. Please try again."), response.status, fields, code, retryAfter);
    }
    return { data, status: response.status };
  }
  private async token(): Promise<string> {
    if (!this.csrfToken) {
      const { data } = await this.request("auth/csrf");
      if (typeof data.csrfToken !== "string" || !data.csrfToken) unexpected();
      this.csrfToken = data.csrfToken as string;
    }
    return this.csrfToken;
  }
  private async mutate(path: string, body?: unknown) {
    const token = await this.token();
    return this.request(path, {
      method: "POST", headers: { "Content-Type": "application/json", "X-CSRFToken": token },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }
  private authenticated(data: Record<string, unknown>): Account {
    this.csrfToken = typeof data.csrfToken === "string" && data.csrfToken ? data.csrfToken : null;
    return readAccount(data.user);
  }
  async current(): Promise<Account | null> {
    try { return readAccount((await this.request("accounts/me")).data.user); }
    catch (error) {
      if (error instanceof AccountError && error.status === 403) return null;
      throw error;
    }
  }
  async register(input: Registration): Promise<Verification> {
    const { data, status } = await this.mutate("auth/register", input);
    if (status !== 201) unexpected();
    return readVerification(data.verification, "signup");
  }
  async login(input: Pick<Registration, "email" | "password">): Promise<LoginResult> {
    const { data, status } = await this.mutate("auth/login", input);
    if (status === 202) return { kind: "verification", verification: readVerification(data.verification, "login") };
    if (status !== 200) unexpected();
    return { kind: "authenticated", user: this.authenticated(data) };
  }
  async verify(verification: Verification, code: string): Promise<VerifyResult> {
    if (verification.purpose === "password_reset") unexpected();
    const { data, status } = await this.mutate("auth/verify-email", { verification_id: verification.id, code });
    if (status !== 200 || data.verified !== true || data.purpose !== verification.purpose) unexpected();
    if (verification.purpose === "signup") return { purpose: "signup" };
    return { purpose: verification.purpose, user: verification.purpose === "login" ? this.authenticated(data) : readAccount(data.user) };
  }
  async resend(verification: Verification): Promise<Verification> {
    const { data, status } = await this.mutate("auth/resend-email", { verification_id: verification.id });
    if (status !== 202) unexpected();
    return readVerification(data.verification, verification.purpose);
  }
  async changeLoginCode(password: string, enabled: boolean): Promise<Verification> {
    const { data, status } = await this.mutate("accounts/login-email-code", { password, enabled });
    if (status !== 202) unexpected();
    return readVerification(data.verification, "login_setting");
  }
  async forgotPassword(email: string): Promise<Verification> {
    const { data, status } = await this.mutate("auth/forgot-password", { email });
    if (status !== 202) unexpected();
    return readVerification(data.verification, "password_reset");
  }
  async resetPassword(verification: Verification, code: string, password: string): Promise<{ reset: true; notification_sent: boolean }> {
    if (verification.purpose !== "password_reset") unexpected();
    const { data, status } = await this.mutate("auth/reset-password", { verification_id: verification.id, code, password });
    if (status !== 200 || data.reset !== true || typeof data.notification_sent !== "boolean") unexpected();
    // Reset signs the browser out. Bootstrap again before an explicit new login.
    this.csrfToken = null;
    return { reset: true, notification_sent: data.notification_sent as boolean };
  }
  async logout(): Promise<void> {
    await this.mutate("auth/logout");
    this.csrfToken = null;
  }
}
