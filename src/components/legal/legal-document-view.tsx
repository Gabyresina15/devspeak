import Link from "next/link";
import { Terminal } from "lucide-react";
import { LEGAL_CHECKBOX_COPY } from "@/lib/legal/copy";
import {
  LEGAL_DOCUMENT_VERSIONS,
  type LegalLocale,
} from "@/lib/legal/constants";
import { getLegalMarkdown, type LegalDocumentKind } from "@/lib/legal/documents";
import { renderLegalMarkdown } from "@/lib/legal/markdown";

interface LegalDocumentViewProps {
  kind: LegalDocumentKind;
  locale: LegalLocale;
}

export function LegalDocumentView({ kind, locale }: LegalDocumentViewProps) {
  const copy = LEGAL_CHECKBOX_COPY[locale];
  const markdown = getLegalMarkdown(kind, locale);
  const otherLocale: LegalLocale = locale === "es" ? "en" : "es";
  const path = kind === "privacy" ? "/privacy" : "/terms";
  const otherPath = kind === "privacy" ? "/terms" : "/privacy";

  return (
    <div className="min-h-screen bg-background bg-grid-subtle">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary">
              <Terminal className="h-4 w-4" />
            </div>
            DevSpeak
          </Link>
          <nav className="flex items-center gap-3 text-xs">
            <Link
              href={`${path}?lang=${otherLocale}`}
              className="text-muted-foreground hover:text-foreground"
            >
              {locale === "es" ? "English" : "Español"}
            </Link>
            <Link
              href={`${otherPath}?lang=${locale}`}
              className="text-muted-foreground hover:text-foreground"
            >
              {kind === "privacy"
                ? locale === "es"
                  ? "Términos"
                  : "Terms"
                : locale === "es"
                  ? "Privacidad"
                  : "Privacy"}
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <p className="mb-6 rounded-lg border border-border/70 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
          {copy.spanishPrevails}{" "}
          <span className="font-mono text-[11px]">
            {kind === "privacy"
              ? LEGAL_DOCUMENT_VERSIONS.privacy
              : LEGAL_DOCUMENT_VERSIONS.terms}
          </span>
        </p>
        <article lang={locale}>{renderLegalMarkdown(markdown)}</article>
        <footer className="mt-12 flex flex-wrap gap-4 border-t border-border/50 pt-6 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            {locale === "es" ? "Inicio" : "Home"}
          </Link>
          <Link href="/signup" className="hover:text-foreground">
            {locale === "es" ? "Crear cuenta" : "Create account"}
          </Link>
          <Link href={`${otherPath}?lang=${locale}`} className="hover:text-foreground">
            {kind === "privacy"
              ? locale === "es"
                ? "Términos y Condiciones"
                : "Terms and Conditions"
              : locale === "es"
                ? "Política de Privacidad"
                : "Privacy Policy"}
          </Link>
        </footer>
      </main>
    </div>
  );
}
