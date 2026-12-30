import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  LISTENING_CLIPS,
  gradeListeningClipSubmission,
} from "@/lib/listening/clips";
import { recordEngagementEvent } from "@/lib/engagement/service";
import { formatDbError } from "@/lib/api/db-error";

const CompleteListeningSchema = z.object({
  clipId: z.string().trim().min(3).max(60),
  answers: z
    .record(z.string().max(60), z.number().int().min(0).max(2))
    .refine((obj) => Object.keys(obj).length <= 10, {
      message: "Too many listening answers.",
    }),
  dictationText: z.string().max(400).optional().default(""),
});

export async function POST(request: Request) {
  if (!getSupabaseEnv().isConfigured || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Server persistence is not configured." },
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

  const parsed = CompleteListeningSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid listening payload." },
      { status: 400 }
    );
  }

  const clip = LISTENING_CLIPS.find((c) => c.id === parsed.data.clipId);
  if (!clip) {
    return NextResponse.json(
      { error: "Listening clip not found." },
      { status: 404 }
    );
  }

  // Server-authoritative grading for comprehension MCQs + dictation (SEC-02 & SEC-06)
  const graded = gradeListeningClipSubmission(
    clip,
    parsed.data.answers,
    parsed.data.dictationText
  );

  const admin = createSupabaseAdminClient();
  const { data: saved, error: rpcError } = await admin.rpc(
    "record_lesson_completion_server",
    {
      p_user_id: user.id,
      p_unit_slug: clip.lessonSlug,
      p_cefr_band: clip.cefrBand,
      p_drill_score: graded.combinedScore,
    }
  );

  if (rpcError) {
    return NextResponse.json(
      { error: formatDbError("Could not save listening progress", rpcError) },
      { status: 500 }
    );
  }

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "foundation_lesson",
    highAccuracy: graded.combinedScore >= 85,
  });

  return NextResponse.json({
    completion: saved,
    combinedScore: graded.combinedScore,
    comprehensionPercent: graded.comprehensionPercent,
    comprehensionResults: graded.comprehensionResults,
    dictationResult: graded.dictationResult,
    reward,
  });
}
