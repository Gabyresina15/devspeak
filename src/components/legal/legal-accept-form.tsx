"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, Terminal } from "lucide-react";
import { AccountConsentFields, accountConsentsComplete } from "@/components/legal/account-consent-fields";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { parseLegalLocale, type LegalLocale } from "@/lib/legal/constants";
import { LEGAL_CHECKBOX_COPY } from "@/lib/legal/copy";
import { sanitizeNextPath } from "@/lib/auth/redirect";

export function LegalAcceptForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale: LegalLocale = parseLegalLocale(searchParams.get("lang") ?? undefined);
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/dashboard");

  const [termsPrivacyAge, setTermsPrivacyAge] = React.useState(false);
  const [usTransfer, setUsTransfer] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const canSubmit = accountConsentsComplete(termsPrivacyAge, usTransfer);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/legal/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          termsPrivacyAge: true,
          usTransfer: true,
        }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(
          payload.error ??
            (locale === "es"
              ? "No se pudo registrar la aceptación."
              : "Could not record acceptance.")
        );
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : locale === "es"
            ? "Error de red."
            : "Network error."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background bg-grid-subtle px-4 py-12">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2 text-sm font-semibold tracking-tight"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary">
          <Terminal className="h-4 w-4" />
        </div>
        DevSpeak
      </Link>

      <Card className="w-full max-w-lg border-border/80 bg-card/90">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-xl">
              {locale === "es"
                ? "Aceptación legal requerida"
                : "Legal acceptance required"}
            </CardTitle>
            <Link
              href={`/legal/accept?lang=${locale === "es" ? "en" : "es"}&next=${encodeURIComponent(nextPath)}`}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              {locale === "es" ? "English" : "Español"}
            </Link>
          </div>
          <CardDescription>
            {locale === "es"
              ? "Para usar DevSpeak tenés que aceptar los Términos, la Política de Privacidad, declarar que sos mayor de 18 años y dar el consentimiento expreso de transferencia a Estados Unidos."
              : "To use DevSpeak you must accept the Terms, the Privacy Policy, confirm you are at least 18, and give express consent to the transfer to the United States."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{errorMessage}</span>
              </div>
            )}
            <AccountConsentFields
              locale={locale}
              termsPrivacyAge={termsPrivacyAge}
              usTransfer={usTransfer}
              onTermsPrivacyAgeChange={setTermsPrivacyAge}
              onUsTransferChange={setUsTransfer}
              disabled={busy}
            />
            {!canSubmit && (
              <p className="text-sm text-zinc-200">
                {LEGAL_CHECKBOX_COPY[locale].checkBothBoxes}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={!canSubmit || busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {locale === "es" ? "Aceptar y continuar" : "Accept and continue"}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col items-stretch gap-2 border-t border-border/60 pt-4">
          <Button type="button" variant="outline" onClick={() => void handleSignOut()}>
            {locale === "es" ? "Cerrar sesión" : "Sign out"}
          </Button>
          <p className="text-center text-[11px] text-muted-foreground">
            {locale === "es"
              ? "Si no aceptás, no podés usar la cuenta. También podés borrar la cuenta después de aceptar, desde Configuración."
              : "If you do not accept, you cannot use the account. After accepting, you can also delete the account from Settings."}
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
