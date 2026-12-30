import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { EfSetSubmissionSchema } from "@/lib/validations/onboarding";
import { CEFR_LEVEL_META } from "@/lib/validations/domain";
import { formatDbError } from "@/lib/api/db-error";

export async function POST(request: Request) {
  if (!getSupabaseEnv().isConfigured || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      {
        error: "Server calibration persistence is not configured.",
      },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = EfSetSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid EF SET payload.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const levelMeta = CEFR_LEVEL_META[input.assignedLevel];

  // Protect exam-verified CEFR levels from being overwritten by self-reported EF SET imports
  const { data: existingProfile, error: readProfileError } = await supabase
    .from("profiles")
    .select("id, cefr_level, cefr_level_source")
    .eq("id", user.id)
    .maybeSingle();

  if (readProfileError) {
    return NextResponse.json(
      { error: formatDbError("Failed to inspect current profile", readProfileError) },
      { status: 500 }
    );
  }

  if (existingProfile?.cefr_level_source === "verified_exam") {
    return NextResponse.json(
      {
        error:
          "Your CEFR level is certified by an official 4-skill promotion exam and cannot be overwritten by a self-reported EF SET import.",
      },
      { status: 409 }
    );
  }

  const numericSubScores = [
    input.readingScore,
    input.listeningScore,
    input.speakingScore,
    input.writingScore,
  ].filter((val): val is number => typeof val === "number");

  const overallScore =
    numericSubScores.length > 0
      ? Math.round(
          numericSubScores.reduce((acc, cur) => acc + cur, 0) /
            numericSubScores.length
        )
      : null;

  const admin = createSupabaseAdminClient();
  if (existingProfile) {
    // Conditional update closes race window against a concurrent exam certification
    const { data: updatedProfile, error: profileError } = await admin
      .from("profiles")
      .update({
        dev_role: input.devRole,
        cefr_level: input.assignedLevel,
        cefr_level_source: "self_reported_ef_set",
        spanish_support_enabled: levelMeta.spanishScaffoldingDefault,
        tts_speed: levelMeta.defaultTtsSpeed,
        onboarding_completed: true,
      })
      .eq("id", user.id)
      .neq("cefr_level_source", "verified_exam")
      .select("id")
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: formatDbError("Failed to update profile", profileError) },
        { status: 500 }
      );
    }

    if (!updatedProfile) {
      return NextResponse.json(
        {
          error:
            "Your CEFR level is certified by an official 4-skill promotion exam and cannot be overwritten by a self-reported EF SET import.",
        },
        { status: 409 }
      );
    }
  } else {
    const { error: insertProfileError } = await admin.from("profiles").insert({
      id: user.id,
      dev_role: input.devRole,
      cefr_level: input.assignedLevel,
      cefr_level_source: "self_reported_ef_set",
      spanish_support_enabled: levelMeta.spanishScaffoldingDefault,
      tts_speed: levelMeta.defaultTtsSpeed,
      onboarding_completed: true,
    });

    if (insertProfileError) {
      return NextResponse.json(
        { error: formatDbError("Failed to initialize profile", insertProfileError) },
        { status: 500 }
      );
    }
  }

  const summaryFeedback = `Imported self-reported EF SET result (${input.assignedLevel}). Calibrated DevSpeak engine to ${levelMeta.bandTitle}.`;

  const { data: assessment, error: assessmentError } = await admin
    .from("cefr_assessments")
    .insert({
      user_id: user.id,
      source: "ef_set",
      assigned_level: input.assignedLevel,
      reading_score: input.readingScore,
      listening_score: input.listeningScore,
      speaking_score: input.speakingScore,
      writing_score: input.writingScore,
      overall_score: overallScore,
      summary_feedback: summaryFeedback,
      raw_payload: {
        certificateUrl: input.certificateUrl,
        devRoleSelected: input.devRole,
        verificationStatus: "self_reported",
      },
    })
    .select("id, assigned_level, overall_score, created_at")
    .single();

  if (assessmentError) {
    return NextResponse.json(
      { error: formatDbError("Failed to record EF SET assessment", assessmentError) },
      { status: 500 }
    );
  }

  return NextResponse.json({
    assessmentId: assessment.id,
    assignedLevel: assessment.assigned_level,
    overallScore: assessment.overall_score,
    spanishSupportEnabled: levelMeta.spanishScaffoldingDefault,
    ttsSpeed: levelMeta.defaultTtsSpeed,
  });
}
