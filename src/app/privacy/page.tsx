import type { Metadata } from "next";
import { LegalDocumentView } from "@/components/legal/legal-document-view";
import { parseLegalLocale } from "@/lib/legal/constants";

export const metadata: Metadata = {
  title: "Política de Privacidad",
  description:
    "Política de Privacidad de DevSpeak. La versión en español prevalece.",
};

export default async function PrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const params = await searchParams;
  const locale = parseLegalLocale(params.lang);
  return <LegalDocumentView kind="privacy" locale={locale} />;
}
