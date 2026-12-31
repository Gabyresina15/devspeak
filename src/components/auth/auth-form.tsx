"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Github,
  Loader2,
  Lock,
  Mail,
  Terminal,
  User,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import {
  AccountConsentFields,
  accountConsentsComplete,
} from "@/components/legal/account-consent-fields";
import { parseLegalLocale, type LegalLocale } from "@/lib/legal/constants";
import {
  PENDING_LEGAL_COOKIE,
  PENDING_LEGAL_METADATA_KEY,
  currentAccountConsentSnapshot,
  encodePendingLegalCookie,
} from "@/lib/legal/pending-consent";
import { LEGAL_CHECKBOX_COPY } from "@/lib/legal/copy";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export type OAuthProviderId = "google" | "github";

interface AuthFormProps {
  mode: "login" | "signup";
  supabaseConfigured: boolean;
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthForm({ mode, supabaseConfigured }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [displayName, setDisplayName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isEmailLoading, setIsEmailLoading] = React.useState(false);
  const [loadingProvider, setLoadingProvider] =
    React.useState<OAuthProviderId | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successNotice, setSuccessNotice] = React.useState<string | null>(null);
  const [legalLocale, setLegalLocale] = React.useState<LegalLocale>(
    parseLegalLocale(searchParams.get("lang") ?? undefined)
  );
  const [termsPrivacyAge, setTermsPrivacyAge] = React.useState(false);
  const [usTransfer, setUsTransfer] = React.useState(false);

  const callbackError = searchParams.get("error");
  const callbackDescription = searchParams.get("error_description");
  const derivedCallbackError =
    callbackError === "auth_callback_failed"
      ? `Authentication callback could not be verified${callbackDescription ? ` (${callbackDescription})` : ""}. Please try signing in again.`
      : callbackError === "unconfigured"
        ? "Supabase credentials are missing in .env.local. Configure them first."
        : null;
  const activeErrorMessage = errorMessage ?? derivedCallbackError;

  const defaultNextTarget = mode === "signup" ? "/onboarding" : "/dashboard";
  const safeNextTarget = sanitizeNextPath(
    searchParams.get("next"),
    defaultNextTarget
  );

  const isBusy = isEmailLoading || loadingProvider !== null;
  const signupConsentsReady =
    mode !== "signup" || accountConsentsComplete(termsPrivacyAge, usTransfer);

  async function handleEmailSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

    if (!supabaseConfigured) {
      setErrorMessage(
        "Supabase is not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
      );
      return;
    }

    if (mode === "signup" && !signupConsentsReady) {
      return;
    }

    setIsEmailLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();

      if (mode === "signup") {
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          safeNextTarget
        )}`;
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: redirectTo,
            data: {
              display_name:
                displayName.trim() || email.split("@")[0] || "Developer",
              [PENDING_LEGAL_METADATA_KEY]: currentAccountConsentSnapshot(),
            },
          },
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        if (data.session) {
          const acceptRes = await fetch("/api/legal/accept", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              termsPrivacyAge: true,
              usTransfer: true,
            }),
          });
          if (!acceptRes.ok) {
            router.push("/legal/accept?next=/onboarding");
            router.refresh();
            return;
          }
          router.push("/onboarding");
          router.refresh();
          return;
        }

        setSuccessNotice(
          "Account created! Check your inbox for the confirmation link, or sign in directly if email confirmation is disabled in your Supabase project."
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        router.push(safeNextTarget);
        router.refresh();
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unexpected authentication error."
      );
    } finally {
      setIsEmailLoading(false);
    }
  }

  async function handleOAuthSignIn(provider: OAuthProviderId) {
    setErrorMessage(null);
    setSuccessNotice(null);

    if (!supabaseConfigured) {
      setErrorMessage(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
      );
      return;
    }

    if (mode === "signup" && !signupConsentsReady) {
      return;
    }

    setLoadingProvider(provider);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        safeNextTarget
      )}`;

      document.cookie = `${PENDING_LEGAL_COOKIE}=${encodePendingLegalCookie()}; Path=/; Max-Age=3600; SameSite=Lax`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          ...(provider === "google"
            ? { queryParams: { prompt: "select_account" } }
            : {}),
        },
      });

      if (error) {
        setErrorMessage(error.message);
        setLoadingProvider(null);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : `Could not initiate ${provider === "google" ? "Google" : "GitHub"} OAuth.`
      );
      setLoadingProvider(null);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background bg-grid-subtle px-4 py-12">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary">
          <Terminal className="h-4 w-4" />
        </div>
        <span>DevSpeak</span>
      </Link>

      <Card className="w-full max-w-md border-border/80 bg-card/90 backdrop-blur">
        <CardHeader className="space-y-1">
          <CardTitle className="text-xl">
            {mode === "login"
              ? "Sign in to DevSpeak"
              : "Create your developer profile"}
          </CardTitle>
          <CardDescription>
            {mode === "login"
              ? "Resume your CEFR-calibrated English practice and Error Vault reviews."
              : "Start with an EF SET score or take the 5-minute adaptive technical placement test."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {!supabaseConfigured && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              <p className="font-medium">Local setup required (.env.local)</p>
              <p className="mt-1 text-amber-200/80">
                Configure <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
                and <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                to enable authentication and persistence.
              </p>
            </div>
          )}

          {activeErrorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{activeErrorMessage}</span>
            </div>
          )}

          {successNotice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{successNotice}</span>
            </div>
          )}

          {mode === "login" && (
            <>
              <div className="space-y-2.5">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={isBusy}
                  onClick={() => void handleOAuthSignIn("google")}
                >
                  {loadingProvider === "google" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <GoogleIcon />
                  )}
                  Continue with Google
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={isBusy}
                  onClick={() => void handleOAuthSignIn("github")}
                >
                  {loadingProvider === "github" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Github className="h-4 w-4" />
                  )}
                  Continue with GitHub
                </Button>
              </div>

              <div className="relative flex items-center py-1">
                <Separator className="flex-1" />
                <span className="px-3 text-[11px] uppercase tracking-wider text-muted-foreground">
                  or with email
                </span>
                <Separator className="flex-1" />
              </div>
            </>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="displayName">Display Name</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="displayName"
                    type="text"
                    placeholder="Gabriel"
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="pl-9"
                    autoComplete="name"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">Work or Personal Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  required
                  placeholder="you@domain.dev"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                />
              </div>
            </div>

            {mode === "signup" && (
              <div className="space-y-2 rounded-lg border border-border/70 bg-background/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-zinc-100">
                    {legalLocale === "es"
                      ? "Aceptación legal"
                      : "Legal acceptance"}
                  </p>
                  <button
                    type="button"
                    className="text-xs text-zinc-200 hover:text-white"
                    onClick={() =>
                      setLegalLocale((current) =>
                        current === "es" ? "en" : "es"
                      )
                    }
                  >
                    {legalLocale === "es" ? "English" : "Español"}
                  </button>
                </div>
                <AccountConsentFields
                  locale={legalLocale}
                  termsPrivacyAge={termsPrivacyAge}
                  usTransfer={usTransfer}
                  onTermsPrivacyAgeChange={setTermsPrivacyAge}
                  onUsTransferChange={setUsTransfer}
                  disabled={isBusy}
                />
                {!signupConsentsReady && (
                  <p className="text-sm text-zinc-200">
                    {LEGAL_CHECKBOX_COPY[legalLocale].checkBothBoxes}
                  </p>
                )}
              </div>
            )}

            {mode === "signup" && (
              <div className="space-y-2.5">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={isBusy || !signupConsentsReady}
                  onClick={() => void handleOAuthSignIn("google")}
                >
                  {loadingProvider === "google" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <GoogleIcon />
                  )}
                  Continue with Google
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={isBusy || !signupConsentsReady}
                  onClick={() => void handleOAuthSignIn("github")}
                >
                  {loadingProvider === "github" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Github className="h-4 w-4" />
                  )}
                  Continue with GitHub
                </Button>
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={isBusy || !signupConsentsReady}
            >
              {isEmailLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login" ? "Sign In" : "Create Account & Calibrate"}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex-col gap-3 border-t border-border/60 pt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <Link href="/privacy" className="hover:text-foreground">
              Privacidad
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Términos
            </Link>
          </div>
          {mode === "login" ? (
            <span>
              New to DevSpeak?{" "}
              <Link
                href={
                  searchParams.get("next")
                    ? `/signup?next=${encodeURIComponent(safeNextTarget)}`
                    : "/signup"
                }
                className="font-medium text-primary hover:underline"
              >
                Create an account
              </Link>
            </span>
          ) : (
            <span>
              Already registered?{" "}
              <Link
                href={
                  searchParams.get("next")
                    ? `/login?next=${encodeURIComponent(safeNextTarget)}`
                    : "/login"
                }
                className="font-medium text-primary hover:underline"
              >
                Sign in
              </Link>
            </span>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
