import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  FOUNDATION_UNITS,
  evaluateFoundationDrill,
} from "@/lib/learn/curriculum";
import {
  consumeDrillCheckQuota,
  MAX_DRILL_ATTEMPTS_BEFORE_REVEAL,
} from "@/lib/learn/drill-check-limiter";

const NonEmptyDrillSubmissionSchema = z
  .object({
    assembledTokens: z.array(z.string().max(80)).max(30).optional(),
    selectedOptionIndex: z.number().int().min(0).max(5).nullable().optional(),
    filledText: z.string().max(300).optional(),
  })
  .refine(
    (s) => {
      const hasTokens =
        Array.isArray(s.assembledTokens) &&
        s.assembledTokens.some((t) => t.trim().length > 0);
      const hasOption = typeof s.selectedOptionIndex === "number";
      const hasText =
        typeof s.filledText === "string" && s.filledText.trim().length > 0;
      return hasTokens || hasOption || hasText;
    },
    { message: "Provide a non-empty drill answer before checking." }
  );

const CheckDrillRequestSchema = z.object({
  unitSlug: z.string().trim().min(3).max(80),
  drillId: z.string().trim().min(2).max(80),
  submission: NonEmptyDrillSubmissionSchema,
});

/**
 * Fast, zero-AI-cost server drill checker so curriculum answer keys never ship
 * to the browser bundle (SEC-06).
 *
 * Anti-probing policy:
 * - Rejects empty submissions with HTTP 400.
 * - Rate-limits checks per (userId, unitSlug, drillId) -> HTTP 429.
 * - Returns ONLY `{ passed, attemptNumber, maxAttempts }` on early wrong answers;
 *   reveals `expectedDisplay` and explanations strictly when `passed === true`
 *   or on the final attempt (`attemptNumber >= MAX_DRILL_ATTEMPTS_BEFORE_REVEAL`).
 */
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

  const parsed = CheckDrillRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid drill payload." },
      { status: 400 }
    );
  }

  const unit = FOUNDATION_UNITS.find((u) => u.slug === parsed.data.unitSlug);
  if (!unit) {
    return NextResponse.json(
      { error: "Foundation unit not found." },
      { status: 404 }
    );
  }

  const drill = unit.drills.find((d) => d.id === parsed.data.drillId);
  if (!drill) {
    return NextResponse.json(
      { error: "Drill not found in unit." },
      { status: 404 }
    );
  }

  const quota = consumeDrillCheckQuota({
    userId: user.id,
    unitSlug: unit.slug,
    drillId: drill.id,
  });

  if (!quota.allowed) {
    return NextResponse.json(
      { error: "Too many check attempts for this exercise. Please wait a few minutes." },
      { status: 429 }
    );
  }

  const result = evaluateFoundationDrill(drill, {
    assembledTokens: parsed.data.submission.assembledTokens,
    selectedOptionIndex: parsed.data.submission.selectedOptionIndex ?? null,
    filledText: parsed.data.submission.filledText,
  });

  const shouldRevealAnswer =
    result.passed || quota.attemptNumber >= MAX_DRILL_ATTEMPTS_BEFORE_REVEAL;

  if (!shouldRevealAnswer) {
    return NextResponse.json({
      passed: false,
      attemptNumber: quota.attemptNumber,
      maxAttempts: MAX_DRILL_ATTEMPTS_BEFORE_REVEAL,
    });
  }

  return NextResponse.json({
    passed: result.passed,
    attemptNumber: quota.attemptNumber,
    maxAttempts: MAX_DRILL_ATTEMPTS_BEFORE_REVEAL,
    expectedDisplay: result.expectedDisplay,
    explanationEs: drill.explanationEs,
    explanationEn: drill.explanationEn,
  });
}
