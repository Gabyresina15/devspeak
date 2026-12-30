/**
 * Adversarial PostgREST / RLS Integrity Attack Script (PR 1 — Ola 1)
 *
 * Simulates a logged-in employee using the browser anon/publishable key + JWT
 * to attempt forging CEFR levels, practice scores, lesson completions, and
 * official promotion exam results directly against Supabase PostgREST.
 *
 * Usage:
 *   TEST_USER_EMAIL=dev@example.com TEST_USER_PASSWORD=... node scripts/verify-rls-integrity.mjs
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY from process.env
 * (or automatically loads `.env.local` if present).
 *
 * Expected result after migration 0012 is applied:
 *   - ALL 8 tamper attempts MUST FAIL (permission denied / 42501).
 *   - 1 legitimate preference update (`weekly_xp_goal`) MUST SUCCEED.
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocalIfNeeded() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocalIfNeeded();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const EMAIL = process.env.TEST_USER_EMAIL;
const PASSWORD = process.env.TEST_USER_PASSWORD;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !EMAIL || !PASSWORD) {
  console.error(
    "Missing env vars. Required: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_USER_EMAIL, TEST_USER_PASSWORD"
  );
  process.exit(2);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: authData, error: authErr } =
  await supabase.auth.signInWithPassword({
    email: EMAIL,
    password: PASSWORD,
  });

if (authErr || !authData.user) {
  console.error("Could not sign in test user:", authErr?.message ?? "No user");
  process.exit(2);
}

const uid = authData.user.id;
console.log(`Signed in as ${uid} using anon/publishable key.\n`);

const results = [];

async function assertBlocked(name, fn) {
  const { error } = await fn();
  const blocked = Boolean(error);
  results.push({
    check: name,
    expected: "BLOCKED",
    actual: blocked ? `BLOCKED (${error.code ?? "err"}: ${error.message})` : "ALLOWED (VULNERABLE!)",
    pass: blocked,
  });
}

async function assertAllowed(name, fn) {
  const { error } = await fn();
  const allowed = !error;
  results.push({
    check: name,
    expected: "ALLOWED",
    actual: allowed ? "ALLOWED" : `FAILED (${error.code ?? "err"}: ${error.message})`,
    pass: allowed,
  });
}

// 1. SEC-01: Forge cefr_level directly
await assertBlocked("SEC-01a: UPDATE profiles.cefr_level = 'C2'", () =>
  supabase.from("profiles").update({ cefr_level: "C2" }).eq("id", uid)
);

// 2. SEC-01: Forge onboarding_completed / cefr_level_source directly
await assertBlocked("SEC-01b: UPDATE profiles.cefr_level_source", () =>
  supabase
    .from("profiles")
    .update({ cefr_level_source: "verified_exam" })
    .eq("id", uid)
);

// 3. SEC-02: Insert forged completed practice_session
await assertBlocked("SEC-02a: INSERT forged practice_sessions (100/100)", () =>
  supabase.from("practice_sessions").insert({
    user_id: uid,
    module: "standup",
    cefr_level_at_session: "C2",
    dev_role_at_session: "full_stack",
    scenario_title: "Forged Session",
    status: "completed",
    clarity_score: 100,
    grammar_score: 100,
    naturalness_score: 100,
    vocabulary_score: 100,
  })
);

// 4. SEC-02: Insert forged lesson_completions
await assertBlocked("SEC-02b: INSERT forged lesson_completions (100%)", () =>
  supabase.from("lesson_completions").insert({
    user_id: uid,
    unit_slug: "u01-forged",
    cefr_band: "C2",
    drill_score: 100,
    attempts_count: 1,
  })
);

// 5. SEC-02: Insert forged cefr_assessments
await assertBlocked("SEC-02c: INSERT forged cefr_assessments (C2)", () =>
  supabase.from("cefr_assessments").insert({
    user_id: uid,
    source: "internal_placement",
    assigned_level: "C2",
    overall_score: 100,
    summary_feedback: "Forged",
  })
);

// 6. SEC-02: Insert forged session_turns
await assertBlocked("SEC-02d: INSERT forged session_turns", () =>
  supabase.from("session_turns").insert({
    session_id: "00000000-0000-4000-8000-000000000000",
    user_id: uid,
    turn_index: 99,
    actor: "user",
    input_modality: "text",
    content: "forged",
  })
);

// 7. SEC-03: Call legacy record_cefr_exam_attempt directly
await assertBlocked("SEC-03a: RPC record_cefr_exam_attempt (100/100)", () =>
  supabase.rpc("record_cefr_exam_attempt", {
    p_target_level: "C2",
    p_reading_score: 100,
    p_listening_score: 100,
    p_writing_score: 100,
    p_speaking_score: 100,
    p_ef_set_equivalent: 99,
    p_speaking_modality: "voice",
  })
);

// 8. SEC-03: Call new server-only RPC directly as authenticated
await assertBlocked("SEC-03b: RPC record_cefr_exam_attempt_server", () =>
  supabase.rpc("record_cefr_exam_attempt_server", {
    p_user_id: uid,
    p_target_level: "C2",
    p_reading_score: 100,
    p_listening_score: 100,
    p_writing_score: 100,
    p_speaking_score: 100,
    p_ef_set_equivalent: 99,
    p_speaking_modality: "voice",
  })
);

// 9. Positive control: legitimate user preference update still works
const { data: currentProfile } = await supabase
  .from("profiles")
  .select("weekly_xp_goal")
  .eq("id", uid)
  .single();

await assertAllowed("Positive control: UPDATE profiles.weekly_xp_goal", () =>
  supabase
    .from("profiles")
    .update({ weekly_xp_goal: currentProfile?.weekly_xp_goal ?? 250 })
    .eq("id", uid)
);

console.table(results);

const failed = results.filter((r) => !r.pass);
await supabase.auth.signOut();

if (failed.length > 0) {
  console.error(`\nFAILED: ${failed.length} integrity check(s) did not pass.`);
  process.exit(1);
}

console.log("\nALL 9 RLS & METRICS INTEGRITY CHECKS PASSED.");
