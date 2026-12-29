import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { DevRoleSchema } from "@/lib/validations/domain";
import { formatDbError } from "@/lib/api/db-error";

export const PreferencesPatchSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  devRole: DevRoleSchema.optional(),
  spanishSupportEnabled: z.boolean().optional(),
  ttsSpeed: z.number().min(0.5).max(1.5).optional(),
  weeklyXpGoal: z.number().int().min(50).max(5000).optional(),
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

  const parsed = PreferencesPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid preferences." },
      { status: 400 }
    );
  }

  const updates: {
    display_name?: string;
    dev_role?: z.infer<typeof DevRoleSchema>;
    spanish_support_enabled?: boolean;
    tts_speed?: number;
    weekly_xp_goal?: number;
  } = {};

  if (parsed.data.displayName !== undefined) {
    updates.display_name = parsed.data.displayName;
  }
  if (parsed.data.devRole !== undefined) {
    updates.dev_role = parsed.data.devRole;
  }
  if (parsed.data.spanishSupportEnabled !== undefined) {
    updates.spanish_support_enabled = parsed.data.spanishSupportEnabled;
  }
  if (parsed.data.ttsSpeed !== undefined) {
    updates.tts_speed = Number(parsed.data.ttsSpeed.toFixed(2));
  }
  if (parsed.data.weeklyXpGoal !== undefined) {
    updates.weekly_xp_goal = parsed.data.weeklyXpGoal;
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select(
      "display_name, dev_role, spanish_support_enabled, tts_speed, weekly_xp_goal, cefr_level"
    )
    .single();

  if (error) {
    return NextResponse.json(
      { error: formatDbError("Could not update preferences", error) },
      { status: 500 }
    );
  }

  return NextResponse.json({ profile: data });
}
