import type { MetadataRoute } from "next";

function resolveBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      // Fall back safely if malformed
    }
  }
  return "http://localhost:3000";
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = resolveBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/signup", "/privacy", "/terms", "/verify/"],
        disallow: [
          "/api/",
          "/auth/",
          "/onboarding",
          "/dashboard",
          "/learn",
          "/listening",
          "/simulator",
          "/async-lab",
          "/speaking",
          "/vault",
          "/exam",
          "/team",
          "/join/",
          "/founder",
          "/profile",
          "/settings",
          "/legal/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
