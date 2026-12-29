/**
 * Sanitizes a post-authentication `next` redirect target so only safe,
 * same-origin relative paths are allowed (blocks protocol-relative `//evil.com`,
 * backslash `/\evil.com`, external URLs, and auth-loop targets).
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!raw) return fallback;

  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\n") ||
    trimmed.includes("\r")
  ) {
    return fallback;
  }

  // Prevent redirect loops back into auth entry screens
  if (
    trimmed === "/login" ||
    trimmed.startsWith("/login?") ||
    trimmed === "/signup" ||
    trimmed.startsWith("/signup?") ||
    trimmed.startsWith("/auth/callback")
  ) {
    return fallback;
  }

  return trimmed;
}
