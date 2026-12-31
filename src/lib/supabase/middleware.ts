import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { LEGAL_ACCEPT_PATH } from "@/lib/legal/constants";
import { userHasCurrentAccountAcceptances } from "@/lib/legal/acceptance-query";
import {
  isAcceptanceExemptPath,
  isPublicPath,
} from "@/lib/legal/paths";
import { hasSupabaseAuthCookie } from "@/lib/supabase/auth-cookie";
import { materializePendingSignupConsents } from "@/lib/legal/acceptance";
import { PENDING_LEGAL_COOKIE } from "@/lib/legal/pending-consent";

export async function updateSupabaseSession(request: NextRequest) {
  const { url, anonKey, isConfigured } = getSupabaseEnv();
  let supabaseResponse = NextResponse.next({ request });

  const pathname = request.nextUrl.pathname;
  const authCookiePresent = hasSupabaseAuthCookie(request.cookies.getAll());

  // Allow health & static routes when env vars are not configured yet so local setup screen renders cleanly
  if (!isConfigured) {
    return supabaseResponse;
  }

  // Anonymous hits on public pages and health checks do not need an Auth round trip.
  if (
    !authCookiePresent &&
    (isPublicPath(pathname) || pathname === "/api/health")
  ) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options: CookieOptions }[]
      ) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        supabaseResponse = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          supabaseResponse.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isApiPath = pathname.startsWith("/api/");
  const isVerifyPath = pathname.startsWith("/verify/");
  const isManifestPath = pathname === "/manifest.webmanifest";

  if (
    !user &&
    !isPublicPath(pathname) &&
    !isVerifyPath &&
    !isManifestPath &&
    !isApiPath
  ) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user) {
    const acceptanceLookupRequired =
      !isAcceptanceExemptPath(pathname) ||
      pathname === "/login" ||
      pathname === "/signup";

    if (!acceptanceLookupRequired) {
      return supabaseResponse;
    }

    let accepted = await userHasCurrentAccountAcceptances(supabase, user.id);
    if (!accepted) {
      accepted = await materializePendingSignupConsents({
        userId: user.id,
        metadata: user.user_metadata,
        cookieValue: request.cookies.get(PENDING_LEGAL_COOKIE)?.value,
      });
    }

    if (
      accepted &&
      (pathname === "/login" ||
        pathname === "/signup" ||
        pathname === LEGAL_ACCEPT_PATH)
    ) {
      const dashboardUrl = request.nextUrl.clone();
      dashboardUrl.pathname = "/dashboard";
      dashboardUrl.search = "";
      return NextResponse.redirect(dashboardUrl);
    }

    if (!accepted && (pathname === "/login" || pathname === "/signup")) {
      const acceptUrl = request.nextUrl.clone();
      acceptUrl.pathname = LEGAL_ACCEPT_PATH;
      acceptUrl.search = "";
      return NextResponse.redirect(acceptUrl);
    }

    if (!accepted && !isAcceptanceExemptPath(pathname)) {
      if (isApiPath) {
        return NextResponse.json(
          {
            error:
              "Legal acceptance is required before using this account.",
          },
          { status: 403 }
        );
      }

      const acceptUrl = request.nextUrl.clone();
      acceptUrl.pathname = LEGAL_ACCEPT_PATH;
      acceptUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(acceptUrl);
    }
  }

  return supabaseResponse;
}
