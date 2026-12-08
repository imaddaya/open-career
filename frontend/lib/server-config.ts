import type { NextConfig } from "next";

// Imported only by next.config.ts and tests. Never expose this as NEXT_PUBLIC_*.
export function serverConfig(apiOrigin: string | undefined): NextConfig {
  if (apiOrigin !== undefined && apiOrigin !== "http://backend:8000") {
    throw new Error("OPEN_CAREER_API_ORIGIN must be http://backend:8000 for the reviewed local integration, or unset.");
  }
  return {
    poweredByHeader: false,
    allowedDevOrigins: ["127.0.0.1"],
    // Django's documented API paths end in '/'. Preserve them through Next.
    skipTrailingSlashRedirect: true,
    async rewrites() {
      return apiOrigin ? [{
        source: "/api/v1/:path*",
        destination: `${apiOrigin}/api/v1/:path*/`,
      }] : [];
    },
  };
}
