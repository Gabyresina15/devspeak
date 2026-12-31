/**
 * Supabase SSR stores the session in cookies named `sb-<project-ref>-auth-token`
 * and chunked variants (`...auth-token.0`). Anonymous visitors have none of these.
 */
export function hasSupabaseAuthCookie(
  cookies: ReadonlyArray<{ name: string }>
): boolean {
  return cookies.some(
    (cookie) =>
      cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token")
  );
}
