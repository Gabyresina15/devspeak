import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { CefrLevelSchema } from "@/lib/validations/domain";
import { inspectAndRedactSecrets } from "@/lib/ai/guardrails";
import { recordEngagementEvent } from "@/lib/engagement/service";
import { formatDbError } from "@/lib/api/db-error";

const ModuleTypeOptionalSchema = z
  .enum([
    "standup",
    "pr_review",
    "pair_bug_triage",
    "interview_hr",
    "interview_star",
    "interview_system_design",
    "async_slack",
    "async_pr",
    "async_ticket",
    "async_rfc",
    "speaking_drill",
  ])
  .nullable();

const SaveChunkRequestSchema = z.object({
  chunkPhrase: z.string().trim().min(3).max(240),
  usageContext: z.string().trim().min(2).max(200),
  translationOrNote: z.string().trim().max(320).nullable(),
  cefrTarget: CefrLevelSchema,
  sourceModule: ModuleTypeOptionalSchema,
});

function normalizeChunkKey(phrase: string): string {
  return phrase
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s']/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 140);
}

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

  const parsed = SaveChunkRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid Work Chunk." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const safePhrase = inspectAndRedactSecrets(input.chunkPhrase).sanitizedText;
  const safeContext = inspectAndRedactSecrets(input.usageContext).sanitizedText;
  const safeNote = input.translationOrNote
    ? inspectAndRedactSecrets(input.translationOrNote).sanitizedText
    : null;
  const normalizedKey = normalizeChunkKey(safePhrase);

  const { data: saved, error } = await supabase
    .from("saved_chunks")
    .upsert(
      {
        user_id: user.id,
        chunk_phrase: safePhrase,
        normalized_key: normalizedKey,
        usage_context: safeContext,
        translation_or_note: safeNote,
        cefr_target: input.cefrTarget,
        source_module: input.sourceModule,
      },
      { onConflict: "user_id,normalized_key" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: formatDbError("Could not save Work Chunk", error) },
      { status: 500 }
    );
  }

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "chunk_saved",
  });

  return NextResponse.json({
    chunk: saved,
    reward,
  });
}

const ReviewChunkSchema = z.object({
  id: z.string().uuid(),
  passed: z.boolean(),
  confidence: z.enum(["guess", "unsure", "confident"]).default("confident"),
});

export async function PATCH(request: Request) {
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

  const parsed = ReviewChunkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid chunk review payload." },
      { status: 400 }
    );
  }

  const { data: existing } = await supabase
    .from("saved_chunks")
    .select("*")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Chunk not found." }, { status: 404 });
  }

  const prevStability = Number(existing.stability_days ?? 0);
  let nextStability: number;
  if (!parsed.data.passed) {
    nextStability = 1;
  } else if (parsed.data.confidence === "guess") {
    nextStability = Math.max(1.5, prevStability > 0 ? prevStability * 1.2 : 1.5);
  } else if (parsed.data.confidence === "unsure") {
    nextStability = Math.max(2.5, prevStability > 0 ? prevStability * 1.6 : 2.5);
  } else {
    nextStability = Math.max(3.5, prevStability > 0 ? prevStability * 2.3 : 3.5);
  }

  const intervalDays = Math.max(1, Math.round(nextStability));
  const now = new Date();
  const nextReviewIso = new Date(
    now.getTime() + intervalDays * 86_400_000
  ).toISOString();

  const { data: updated, error } = await supabase
    .from("saved_chunks")
    .update({
      times_reviewed: (existing.times_reviewed ?? 0) + 1,
      stability_days: Number(nextStability.toFixed(2)),
      last_reviewed_at: now.toISOString(),
      next_review_at: nextReviewIso,
    })
    .eq("id", existing.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    await supabase
      .from("saved_chunks")
      .update({
        times_reviewed: (existing.times_reviewed ?? 0) + 1,
      })
      .eq("id", existing.id)
      .eq("user_id", user.id);
  }

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "srs_review",
    highAccuracy: parsed.data.passed && parsed.data.confidence === "confident",
  });

  return NextResponse.json({
    chunk: updated ?? existing,
    intervalDays,
    nextReviewAt: nextReviewIso,
    reward,
  });
}

const DeleteChunkQuerySchema = z.object({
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
  const parsed = DeleteChunkQuerySchema.safeParse({
    id: url.searchParams.get("id"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid chunk UUID is required." },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("saved_chunks")
    .delete()
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: formatDbError("Could not delete Work Chunk", error) },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true });
}
