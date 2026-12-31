import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { userHasCurrentAccountAcceptances } from "@/lib/legal/acceptance-query";
import { materializePendingSignupConsents } from "@/lib/legal/acceptance";
import { PENDING_LEGAL_COOKIE } from "@/lib/legal/pending-consent";
import { LEGAL_ACCEPT_PATH } from "@/lib/legal/constants";

function loginError(
  request: NextRequest,
  code: string,
  description?: string | null
) {
  const url = new URL("/login", request.url);
  url.searchParams.set("error", code);
  if (description) {
    url.searchParams.set("error_description", description.slice(0, 200));
  }
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  const providerError = params.get("error");
  const providerErrorDescription = params.get("error_description");
  const safeNext = sanitizeNextPath(params.get("next"), "/dashboard");

  if (!getSupabaseEnv().isConfigured) {
    return loginError(request, "unconfigured");
  }

  if (providerError) {
    console.error("[auth/callback] provider error", {
      error: providerError,
      description: providerErrorDescription,
    });
    return loginError(
      request,
      "auth_callback_failed",
      providerErrorDescription ?? providerError
    );
  }

  if (!code) {
    console.error("[auth/callback] missing ?code (PKCE flow expects a code)");
    return loginError(
      request,
      "auth_callback_failed",
      "Missing authorization code."
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    console.error("[auth/callback] exchangeCodeForSession failed", {
      message: exchangeError.message,
      status: exchangeError.status,
    });
    return loginError(request, "auth_callback_failed", exchangeError.message);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    let accepted = await userHasCurrentAccountAcceptances(supabase, user.id);
    if (!accepted) {
      accepted = await materializePendingSignupConsents({
        userId: user.id,
        metadata: user.user_metadata,
        cookieValue: request.cookies.get(PENDING_LEGAL_COOKIE)?.value,
      });
    }
    if (!accepted) {
      const acceptUrl = new URL(LEGAL_ACCEPT_PATH, request.url);
      acceptUrl.searchParams.set("next", safeNext);
      return NextResponse.redirect(acceptUrl);
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("onboarding_completed")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      console.error("[auth/callback] profile lookup failed", {
        code: profileError.code,
        message: profileError.message,
      });
    }

    if (!profile || !profile.onboarding_completed) {
      return NextResponse.redirect(new URL("/onboarding", request.url));
    }
  }

  return NextResponse.redirect(new URL(safeNext, request.url));
}
