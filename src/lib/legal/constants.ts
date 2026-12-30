export const LEGAL_DOCUMENT_VERSION = "2026-12-30" as const;

export type LegalDocumentVersion = typeof LEGAL_DOCUMENT_VERSION;

export const ACCOUNT_CONSENT_TYPES = [
  "terms",
  "privacy",
  "age_18",
  "us_transfer",
] as const;

export type AccountConsentType = (typeof ACCOUNT_CONSENT_TYPES)[number];

export const ORG_ADMIN_CONSENT_TYPE = "org_admin" as const;

export type LegalConsentType =
  | AccountConsentType
  | typeof ORG_ADMIN_CONSENT_TYPE;

export const LEGAL_ACCEPT_PATH = "/legal/accept";

export type LegalLocale = "es" | "en";

export function parseLegalLocale(
  raw: string | string[] | undefined
): LegalLocale {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === "en" ? "en" : "es";
}

export function isAccountConsentType(
  value: string
): value is AccountConsentType {
  return (ACCOUNT_CONSENT_TYPES as readonly string[]).includes(value);
}

export function hasCurrentAccountAcceptances(
  rows: ReadonlyArray<{ consent_type: string; document_version: string }>
): boolean {
  const accepted = new Set(
    rows
      .filter((row) => row.document_version === LEGAL_DOCUMENT_VERSION)
      .map((row) => row.consent_type)
  );
  return ACCOUNT_CONSENT_TYPES.every((type) => accepted.has(type));
}
