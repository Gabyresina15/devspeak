import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { SimulatorStartSchema } from "@/lib/validations/practice";
import {
  buildInitialProgressiveHints,
  getOpeningMessageForLevel,
  getSimulatorScenarios,
} from "@/lib/simulator/scenarios";
import { getCefrBand } from "@/lib/ai/cefr-matrix";
import { inspectAndRedactSecrets } from "@/lib/ai/guardrails";

export async function POST(request: Request) {
  if (!getSupabaseEnv().isConfigured || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Server session persistence is not configured." },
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

  const parsed = SimulatorStartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid scenario." },
      { status: 400 }
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("cefr_level, dev_role, spanish_support_enabled")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.cefr_level) {
    return NextResponse.json(
      { error: "Complete CEFR onboarding before starting a simulator." },
      { status: 400 }
    );
  }

  const catalog = getSimulatorScenarios(profile.dev_role);
  const scenario =
    catalog.find((s) => s.id === parsed.data.scenarioId) ?? catalog[0];

  if (!scenario) {
    return NextResponse.json(
      { error: "Scenario catalog unavailable." },
      { status: 404 }
    );
  }

  const rawCustom = parsed.data.customContext?.trim() ?? "";
  const redactedCustom =
    rawCustom.length >= 12 ? inspectAndRedactSecrets(rawCustom) : null;
  const sanitizedCustomContext = redactedCustom?.sanitizedText ?? null;

  const baseOpeningText = getOpeningMessageForLevel(
    scenario,
    profile.cefr_level
  );
  const openingText = sanitizedCustomContext
    ? profile.cefr_level === "A1" || profile.cefr_level === "A2"
      ? `Hi! I reviewed your real work notes before our call. Tell me in simple English: what did you work on, and what is your main focus or blocker right now?`
      : `Thanks for sharing your real context ahead of our sync—I just reviewed it. Walk me through the highest-priority piece first and any key trade-offs or blockers we should align on.`
    : baseOpeningText;

  const effectiveSnippet = sanitizedCustomContext ?? scenario.codeSnippet;
  const scenarioTitle = sanitizedCustomContext
    ? `${scenario.title} (Custom Real-Work)`
    : scenario.title;

  const band = getCefrBand(profile.cefr_level);
  const initialScaffolding =
    band === "foundation" || profile.spanish_support_enabled
      ? scenario.initialScaffoldingA1A2
      : null;

  const supportsProgressiveHints =
    profile.cefr_level === "A1" ||
    profile.cefr_level === "A2" ||
    profile.cefr_level === "B1" ||
    profile.cefr_level === "B2" ||
    profile.spanish_support_enabled;

  const initialProgressiveHints = supportsProgressiveHints
    ? buildInitialProgressiveHints(
        scenario,
        band === "foundation" || profile.spanish_support_enabled
      )
    : null;

  const admin = createSupabaseAdminClient();
  const { data: session, error: sessionError } = await admin
    .from("practice_sessions")
    .insert({
      user_id: user.id,
      module: scenario.module,
      cefr_level_at_session: profile.cefr_level,
      dev_role_at_session: profile.dev_role,
      scenario_title: scenarioTitle,
      scenario_prompt: {
        scenarioId: scenario.id,
        interlocutorRole: scenario.interlocutorRole,
        codeSnippet: effectiveSnippet,
        customContext: sanitizedCustomContext,
      },
      status: "active",
    })
    .select("*")
    .single();

  if (sessionError || !session) {
    return NextResponse.json(
      {
        error: "Could not create practice session. Please try again.",
      },
      { status: 500 }
    );
  }

  const { error: turnError } = await admin.from("session_turns").insert({
    session_id: session.id,
    user_id: user.id,
    turn_index: 0,
    actor: "assistant",
    input_modality: "text",
    content: openingText,
    structured_feedback: initialScaffolding
      ? { scaffolding: initialScaffolding }
      : null,
  });

  if (turnError) {
    return NextResponse.json(
      { error: "Could not initialize opening turn. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    sessionId: session.id,
    module: scenario.module,
    scenarioTitle,
    interlocutorRole: scenario.interlocutorRole,
    codeSnippet: effectiveSnippet,
    customContext: sanitizedCustomContext,
    secretsRedacted: Boolean(redactedCustom?.hasRedactions),
    openingMessage: openingText,
    initialScaffolding,
    initialProgressiveHints,
  });
}
