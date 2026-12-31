import {
  ACCOUNT_CONSENT_TYPES,
  LEGAL_DOCUMENT_VERSIONS,
} from "@/lib/legal/constants";

export const PENDING_LEGAL_METADATA_KEY = "devspeak_legal_consent";
export const PENDING_LEGAL_COOKIE = "devspeak_legal_consent";

export type PendingLegalConsent = Record<
  (typeof ACCOUNT_CONSENT_TYPES)[number],
  string
>;

export function currentAccountConsentSnapshot(): PendingLegalConsent {
  return {
    terms: LEGAL_DOCUMENT_VERSIONS.terms,
    privacy: LEGAL_DOCUMENT_VERSIONS.privacy,
    age_18: LEGAL_DOCUMENT_VERSIONS.age_18,
    us_transfer: LEGAL_DOCUMENT_VERSIONS.us_transfer,
  };
}

export function pendingConsentMatchesCurrent(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return ACCOUNT_CONSENT_TYPES.every(
    (type) => record[type] === LEGAL_DOCUMENT_VERSIONS[type]
  );
}

export function encodePendingLegalCookie(): string {
  return encodeURIComponent(JSON.stringify(currentAccountConsentSnapshot()));
}

export function decodePendingLegalCookie(
  raw: string | undefined
): unknown {
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(decodeURIComponent(raw)) as unknown;
  } catch {
    return null;
  }
}
