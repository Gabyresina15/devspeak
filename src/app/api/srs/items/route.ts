import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { CreateVaultItemSchema } from "@/lib/validations/srs";
import { computeErrorFingerprint } from "@/lib/srs/deduplication";
import { inspectAndRedactSecrets } from "@/lib/ai/guardrails";

export async function POST(request: Request) {
  if (!getSupabaseEnv().isConfigured || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Server vault persistence is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CreateVaultItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid Vault item." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const { normalizedPatternKey, fingerprint } = computeErrorFingerprint(
    input.category,
    input.patternKey
  );

  const safeOrig = inspectAndRedactSecrets(input.originalPhrase).sanitizedText;
  const safeCorr = inspectAndRedactSecrets(input.correctedPhrase).sanitizedText;
  const safeExpl = inspectAndRedactSecrets(input.explanation).sanitizedText;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("upsert_error_vault_item_server", {
    p_user_id: user.id,
    p_pattern_key: normalizedPatternKey,
    p_fingerprint: fingerprint,
    p_category: input.category,
    p_original_phrase: safeOrig,
    p_corrected_phrase: safeCorr,
    p_explanation: safeExpl,
    p_technical_context: input.technicalContext ?? "Manual Vault Entry",
    p_source_session_id: null,
  });

  if (error || !data) {
    console.error("[srs/items] upsert_error_vault_item_server failed:", error);
    return NextResponse.json(
      { error: "Failed to save Vault item. Please retry." },
      { status: 500 }
    );
  }

  return NextResponse.json({ item: data });
}

const DeleteQuerySchema = z.object({
  id: z.string().uuid(),
});

export async function DELETE(request: Request) {
  if (!getSupabaseEnv().isConfigured) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const url = new URL(request.url);
  const parsed = DeleteQuerySchema.safeParse({
    id: url.searchParams.get("id"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid item UUID is required." },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("error_vault_items")
    .delete()
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: `Failed to delete item: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true });
}
