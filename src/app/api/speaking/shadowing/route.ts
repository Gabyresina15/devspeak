import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  getShadowingWarmupForPrompt,
  scoreShadowingSimilarity,
} from "@/lib/speaking/shadowing";
import { inspectAndRedactSecrets } from "@/lib/ai/guardrails";
import {
  recordEngagementEvent,
  type EngagementRewardSummary,
} from "@/lib/engagement/service";

const ShadowingCheckSchema = z.object({
  promptId: z.string().trim().min(1).max(80),
  attemptText: z.string().trim().min(2).max(400),
  inputModality: z.enum(["voice", "text"]),
  claimReward: z.boolean(),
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

  const parsed = ShadowingCheckSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid shadowing payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const { data: profile } = await supabase
    .from("profiles")
    .select("cefr_level, dev_role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.cefr_level) {
    return NextResponse.json(
      { error: "Complete CEFR onboarding first." },
      { status: 400 }
    );
  }

  const warmup = getShadowingWarmupForPrompt(
    input.promptId,
    profile.dev_role,
    profile.cefr_level
  );

  const safeAttempt = inspectAndRedactSecrets(input.attemptText).sanitizedText;
  const result = scoreShadowingSimilarity(warmup.targetSentence, safeAttempt);

  let reward: EngagementRewardSummary | null = null;
  if (result.passedWarmup && input.claimReward) {
    reward = await recordEngagementEvent({
      supabase,
      userId: user.id,
      action: "speaking_shadowing",
      usedVoice: input.inputModality === "voice",
    });
  }

  return NextResponse.json({
    result,
    reward,
  });
}
