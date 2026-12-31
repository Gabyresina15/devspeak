import "server-only";

import {
  ACCOUNT_CONSENT_TYPES,
  ORG_ADMIN_CONSENT_TYPE,
  currentVersionForConsent,
  type AccountConsentType,
} from "@/lib/legal/constants";
import { userHasCurrentAccountAcceptances } from "@/lib/legal/acceptance-query";
import {
  PENDING_LEGAL_METADATA_KEY,
  decodePendingLegalCookie,
  pendingConsentMatchesCurrent,
} from "@/lib/legal/pending-consent";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

export { userHasCurrentAccountAcceptances };

async function insertAcceptanceRow(params: {
  userId: string;
  consentType: AccountConsentType | typeof ORG_ADMIN_CONSENT_TYPE;
  orgId: string | null;
}): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("legal_acceptances").insert({
    user_id: params.userId,
    consent_type: params.consentType,
    document_version: currentVersionForConsent(params.consentType),
    org_id: params.orgId,
  });

  if (!error || error.code === "23505") {
    return;
  }

  throw new Error(error.message);
}

export async function recordAccountAcceptances(userId: string): Promise<void> {
  if (!isSupabaseAdminConfigured()) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required to record legal acceptances."
    );
  }

  for (const consentType of ACCOUNT_CONSENT_TYPES) {
    await insertAcceptanceRow({
      userId,
      consentType,
      orgId: null,
    });
  }

  const admin = createSupabaseAdminClient();
  const recorded = await userHasCurrentAccountAcceptances(admin, userId);
  if (!recorded) {
    throw new Error("Legal acceptances could not be verified after insert.");
  }
}

export async function materializePendingSignupConsents(params: {
  userId: string;
  metadata: unknown;
  cookieValue: string | undefined;
}): Promise<boolean> {
  const metadataRecord =
    params.metadata &&
    typeof params.metadata === "object" &&
    !Array.isArray(params.metadata)
      ? (params.metadata as Record<string, unknown>)
      : null;
  const pendingFromMetadata = metadataRecord?.[PENDING_LEGAL_METADATA_KEY];
  const pendingFromCookie = decodePendingLegalCookie(params.cookieValue);

  if (
    !pendingConsentMatchesCurrent(pendingFromMetadata) &&
    !pendingConsentMatchesCurrent(pendingFromCookie)
  ) {
    return false;
  }

  await recordAccountAcceptances(params.userId);
  return true;
}

export async function recordOrgAdminAcceptance(
  userId: string,
  orgId: string
): Promise<void> {
  if (!isSupabaseAdminConfigured()) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required to record legal acceptances."
    );
  }

  await insertAcceptanceRow({
    userId,
    consentType: ORG_ADMIN_CONSENT_TYPE,
    orgId,
  });
}
