export type Account = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  email_verified: boolean;
};

export type Registration = {
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
};

export class AccountError extends Error {
  constructor(
    message: string,
    public readonly status: number = 0,
    public readonly fields: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "AccountError";
  }
}

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}

function readAccount(value: unknown): Account {
  const user = object(value);
  if (typeof user.id !== "number" || typeof user.email !== "string" ||
      typeof user.first_name !== "string" || typeof user.last_name !== "string" ||
      typeof user.email_verified !== "boolean") {
    throw new AccountError("The account service returned an unexpected response. Please try again.");
  }
  return {
    id: user.id, email: user.email, first_name: user.first_name,
    last_name: user.last_name, email_verified: user.email_verified,
  };
}

// One client per mounted screen: tokens stay in memory, never browser storage.
export class AccountsClient {
  private csrfToken: string | null = null;

  constructor(private readonly fetcher: typeof fetch = (...args) => fetch(...args)) {}

  private async request(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await this.fetcher(`/api/v1/${path}/`, {
        ...init, credentials: "same-origin", cache: "no-store",
      });
    } catch {
      throw new AccountError("Cannot connect to the account service. Check your connection and try again.");
    }
    let data: Record<string, unknown> = {};
    if (response.status !== 204) {
      try { data = object(await response.json()); } catch {
        if (response.ok) throw new AccountError("The account service is unavailable. Please try again.", response.status);
      }
    }
    if (!response.ok) {
      if (response.status === 403 && init.method === "POST") {
        this.csrfToken = null;
        throw new AccountError("Security check failed. Please submit again to refresh your security token. If it continues, reload this page.", 403);
      }
      const fields: Record<string, string[]> = {};
      for (const name of ["email", "password", "first_name", "last_name"]) {
        const messages = data[name];
        if (Array.isArray(messages) && messages.every(item => typeof item === "string")) fields[name] = messages;
      }
      const general = response.status >= 500 ? "The account service is unavailable. Please try again." : typeof data.detail === "string" ? data.detail :
        Array.isArray(data.non_field_errors) ? data.non_field_errors.filter(item => typeof item === "string").join(" ") : "";
      throw new AccountError(general || (Object.keys(fields).length ? "Please check the highlighted fields." : "The request could not be completed. Please try again."), response.status, fields);
    }
    return data;
  }

  private async token(): Promise<string> {
    if (!this.csrfToken) {
      const data = await this.request("auth/csrf");
      if (typeof data.csrfToken !== "string" || !data.csrfToken) throw new AccountError("Could not start a secure request. Please try again.");
      this.csrfToken = data.csrfToken;
    }
    return this.csrfToken;
  }

  private async mutate(path: string, body?: unknown) {
    const token = await this.token();
    return this.request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRFToken": token },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  async current(): Promise<Account | null> {
    try { return readAccount((await this.request("accounts/me")).user); }
    catch (error) {
      if (error instanceof AccountError && error.status === 403) return null;
      throw error;
    }
  }

  async register(input: Registration): Promise<void> {
    await this.mutate("auth/register", input);
    // Registration intentionally does not establish or display a signed-in account.
  }

  async login(input: Pick<Registration, "email" | "password">): Promise<Account> {
    const data = await this.mutate("auth/login", input);
    // Never reuse a pre-login token after Django rotates the CSRF secret.
    this.csrfToken = typeof data.csrfToken === "string" && data.csrfToken ? data.csrfToken : null;
    return readAccount(data.user);
  }

  async logout(): Promise<void> {
    await this.mutate("auth/logout");
    this.csrfToken = null;
  }
}
