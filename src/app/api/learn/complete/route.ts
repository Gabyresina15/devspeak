import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";
import { recordEngagementEvent } from "@/lib/engagement/service";
import { formatDbError } from "@/lib/api/db-error";

const CompleteLessonSchema = z.object({
  unitSlug: z.string().trim().min(3).max(80),
  drillScore: z.number().int().min(0).max(100),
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

  const { data: existing } = await supabase
    .from("lesson_completions")
    .select("drill_score, attempts_count")
    .eq("user_id", user.id)
    .eq("unit_slug", unit.slug)
    .maybeSingle();

  const bestScore = Math.max(
    existing?.drill_score ?? 0,
    parsed.data.drillScore
  );
  const nextAttempts = (existing?.attempts_count ?? 0) + 1;

  const { data: saved, error: upsertError } = await supabase
    .from("lesson_completions")
    .upsert(
      {
        user_id: user.id,
        unit_slug: unit.slug,
        cefr_band: unit.cefrBand,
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
      { error: formatDbError("Could not record lesson progress", upsertError) },
      { status: 500 }
    );
  }

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "foundation_lesson",
    highAccuracy: parsed.data.drillScore >= 90,
  });

  return NextResponse.json({
    completion: saved,
    reward,
  });
}
