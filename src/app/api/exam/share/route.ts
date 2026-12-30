import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { formatDbError } from "@/lib/api/db-error";

const ShareCertificateSchema = z.object({
  attemptId: z.string().uuid("Valid exam attempt ID is required."),
  shared: z.boolean(),
});

export async function POST(request: Request) {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = ShareCertificateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid share payload." },
      { status: 400 }
    );
  }

  const { data: rows, error } = await supabase.rpc(
    "toggle_exam_certificate_sharing",
    {
      p_attempt_id: parsed.data.attemptId,
      p_shared: parsed.data.shared,
    }
  );

  if (error) {
    return NextResponse.json(
      { error: formatDbError("Could not update certificate visibility", error) },
      { status: 400 }
    );
  }

  const row = Array.isArray(rows) ? rows[0] : undefined;
  if (!row) {
    return NextResponse.json(
      { error: "Exam attempt not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    attemptId: row.out_attempt_id,
    isPublicShared: row.out_is_public_shared,
    publicShareToken: row.out_public_share_token,
    verifyPath: `/verify/${row.out_public_share_token}`,
  });
}
