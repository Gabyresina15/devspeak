import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  FOUNDATION_UNITS,
  evaluateFoundationDrill,
} from "@/lib/learn/curriculum";
import { recordEngagementEvent } from "@/lib/engagement/service";
import { formatDbError } from "@/lib/api/db-error";

const DrillSubmissionEntrySchema = z.object({
  assembledTokens: z.array(z.string().max(80)).max(30).optional(),
  selectedOptionIndex: z.number().int().min(0).max(5).nullable().optional(),
  filledText: z.string().max(300).optional(),
});

const CompleteLessonSchema = z.object({
  unitSlug: z.string().trim().min(3).max(80),
  drillSubmissions: z
    .record(z.string().max(80), DrillSubmissionEntrySchema)
    .refine((obj) => Object.keys(obj).length <= 20, {
      message: "Too many drill submissions.",
    }),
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

  const parsed = CompleteLessonSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid lesson payload." },
      { status: 400 }
    );
  }

  const unit = FOUNDATION_UNITS.find((u) => u.slug === parsed.data.unitSlug);
  if (!unit) {
    return NextResponse.json(
      { error: "Foundation unit not found in curriculum." },
      { status: 404 }
    );
  }

  // Server-authoritative drill grading (never trust client-supplied scores — SEC-02)
  let passedCount = 0;
  const drillSolutions = unit.drills.map((drill) => {
    const submission = parsed.data.drillSubmissions[drill.id];
    const evalResult = evaluateFoundationDrill(drill, {
      assembledTokens: submission?.assembledTokens,
      selectedOptionIndex: submission?.selectedOptionIndex ?? null,
      filledText: submission?.filledText,
    });
    if (evalResult.passed) {
      passedCount += 1;
    }
    return {
      drillId: drill.id,
      passed: evalResult.passed,
      expectedDisplay: evalResult.expectedDisplay,
      explanationEs: drill.explanationEs,
      explanationEn: drill.explanationEn,
    };
  });

  const gradedScore =
    unit.drills.length > 0
      ? Math.round((passedCount / unit.drills.length) * 100)
      : 0;

  const admin = createSupabaseAdminClient();
  const { data: saved, error: rpcError } = await admin.rpc(
    "record_lesson_completion_server",
    {
      p_user_id: user.id,
      p_unit_slug: unit.slug,
      p_cefr_band: unit.cefrBand,
      p_drill_score: gradedScore,
    }
  );

  if (rpcError) {
    return NextResponse.json(
      { error: formatDbError("Could not record lesson progress", rpcError) },
      { status: 500 }
    );
  }

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "foundation_lesson",
    highAccuracy: gradedScore >= 90,
  });

  return NextResponse.json({
    completion: saved,
    gradedScore,
    passedDrills: passedCount,
    totalDrills: unit.drills.length,
    drillSolutions,
    reward,
  });
}
