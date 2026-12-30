import { LEGAL_ACCEPT_PATH } from "@/lib/legal/constants";

const PUBLIC_EXACT_PATHS = new Set([
  "/",
  "/login",
  "/signup",
  "/auth/callback",
  "/privacy",
  "/terms",
  "/robots.txt",
  "/sitemap.xml",
  "/manifest.webmanifest",
]);

const ACCEPTANCE_EXEMPT_EXACT_PATHS = new Set([
  ...PUBLIC_EXACT_PATHS,
  LEGAL_ACCEPT_PATH,
  "/api/health",
  "/api/legal/accept",
  "/api/auth/signout",
  "/api/account/delete",
  "/api/speech/status",
]);

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_EXACT_PATHS.has(pathname) || pathname.startsWith("/verify/");
}

export function isAcceptanceExemptPath(pathname: string): boolean {
  return (
    ACCEPTANCE_EXEMPT_EXACT_PATHS.has(pathname) ||
    pathname.startsWith("/verify/")
  );
}
