import {
  PRIVACY_EN_MARKDOWN,
  PRIVACY_ES_MARKDOWN,
  TERMS_EN_MARKDOWN,
  TERMS_ES_MARKDOWN,
} from "@/lib/legal/document-texts";
import type { LegalLocale } from "@/lib/legal/constants";

export type LegalDocumentKind = "privacy" | "terms";

export function getLegalMarkdown(
  kind: LegalDocumentKind,
  locale: LegalLocale
): string {
  if (kind === "privacy") {
    return locale === "en" ? PRIVACY_EN_MARKDOWN : PRIVACY_ES_MARKDOWN;
  }
  return locale === "en" ? TERMS_EN_MARKDOWN : TERMS_ES_MARKDOWN;
}
