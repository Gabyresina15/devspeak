export const LEGAL_DOCUMENT_VERSIONS = {
  terms: "2026-12-30",
  privacy: "2026-12-31",
  age_18: "2026-12-30",
  us_transfer: "2026-12-30",
  org_admin: "2026-12-31",
} as const;

/** @deprecated Use LEGAL_DOCUMENT_VERSIONS. Kept for older imports. */
export const LEGAL_DOCUMENT_VERSION = LEGAL_DOCUMENT_VERSIONS.privacy;

export type LegalDocumentVersion =
  (typeof LEGAL_DOCUMENT_VERSIONS)[keyof typeof LEGAL_DOCUMENT_VERSIONS];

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

export function currentVersionForConsent(
  consentType: LegalConsentType
): string {
  return LEGAL_DOCUMENT_VERSIONS[consentType];
}

export function hasCurrentAccountAcceptances(
  rows: ReadonlyArray<{ consent_type: string; document_version: string }>
): boolean {
  return ACCOUNT_CONSENT_TYPES.every((type) =>
    rows.some(
      (row) =>
        row.consent_type === type &&
        row.document_version === LEGAL_DOCUMENT_VERSIONS[type]
    )
  );
}
