import { describe, expect, it } from "vitest";
import { serverConfig } from "../lib/server-config";

describe("optional local API forwarding", () => {
  it("leaves default/mock mode independent of the integration backend", async () => {
    expect(await serverConfig(undefined).rewrites!()).toEqual([]);
  });

  it("forwards only the API prefix to the fixed reviewed target and preserves trailing slashes", async () => {
    const config = serverConfig("http://backend:8000");
    expect(config.skipTrailingSlashRedirect).toBe(true);
    expect(config.allowedDevOrigins).toEqual(["127.0.0.1"]);
    expect(await config.rewrites!()).toEqual([{
      source: "/api/v1/:path*", destination: "http://backend:8000/api/v1/:path*/",
    }]);
    expect(config).not.toHaveProperty("env");
  });

  it.each(["", "http://localhost:8100", "https://backend:8000", "http://backend:8000/", "http://backend:8000/api", "http://user:pass@backend:8000", "http://other:8000"])("rejects unreviewed target %s", target => {
    expect(() => serverConfig(target)).toThrow("OPEN_CAREER_API_ORIGIN");
  });
});
