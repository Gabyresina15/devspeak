import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { parseLegalLocale } from "@/lib/legal/constants";

export const metadata: Metadata = {
  title: "Términos y Condiciones",
  description:
    "Términos y Condiciones de DevSpeak. La versión en español prevalece.",
};

export default async function TermsPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const params = await searchParams;
  const locale = parseLegalLocale(params.lang);
  return <LegalDocumentView kind="terms" locale={locale} />;
}
