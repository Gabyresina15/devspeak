import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { LISTENING_CLIPS } from "@/lib/listening/clips";
import { recordEngagementEvent } from "@/lib/engagement/service";
import { formatDbError } from "@/lib/api/db-error";

const CompleteListeningSchema = z.object({
  clipId: z.string().trim().min(3).max(60),
  combinedScore: z.number().int().min(0).max(100),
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

  const { data: existing } = await supabase
    .from("lesson_completions")
    .select("drill_score, attempts_count")
    .eq("user_id", user.id)
    .eq("unit_slug", clip.lessonSlug)
    .maybeSingle();

  const bestScore = Math.max(
    existing?.drill_score ?? 0,
    parsed.data.combinedScore
  );
  const nextAttempts = (existing?.attempts_count ?? 0) + 1;

  const { data: saved, error: upsertError } = await supabase
    .from("lesson_completions")
    .upsert(
      {
        user_id: user.id,
        unit_slug: clip.lessonSlug,
        cefr_band: clip.cefrBand,
        drill_score: bestScore,
        attempts_count: nextAttempts,
        completed_at: new Date().toISOString(),
      },
      { onConflict: "user_id,unit_slug" }
    )
    .select("*")
    .single();

  if (upsertError) {
    return NextResponse.json(
      { error: formatDbError("Could not save listening progress", upsertError) },
      { status: 500 }
    );
  }

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "foundation_lesson",
    highAccuracy: parsed.data.combinedScore >= 85,
  });

  return NextResponse.json({
    completion: saved,
    reward,
  });
}
