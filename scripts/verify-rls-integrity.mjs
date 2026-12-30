/**
 * Adversarial PostgREST / RLS Integrity Attack Script (PR 1 — Ola 1)
 *
 * Simulates a logged-in employee using the browser anon/publishable key + JWT
 * to attempt forging CEFR levels, practice scores, lesson completions, SRS logs,
 * Vault mastery flags, and official promotion exam results directly against
 * a STAGING or LOCAL Supabase instance.
 *
 * SAFETY GUARDRAILS:
 *   - NEVER reads `.env.local` automatically (prevents accidental prod hits).
 *   - Refuses to execute against the production project ref (`vjqjunjvxwyudnlkzemc`).
 *   - Strictly verifies PostgreSQL `42501` (insufficient_privilege) on every
 *     table tamper check (and `42501` / PostgREST `PGRST202` on revoked RPCs),
 *     never treating arbitrary network or validation errors as "blocked".
 *
 * Usage:
 *   STAGING_SUPABASE_URL=http://127.0.0.1:54321 \
 *   STAGING_SUPABASE_ANON_KEY=... \
 *   TEST_USER_EMAIL=dev@example.com \
 *   TEST_USER_PASSWORD=... \
 *   node scripts/verify-rls-integrity.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const PRODUCTION_PROJECT_REF = "vjqjunjvxwyudnlkzemc";

const SUPABASE_URL = process.env.STAGING_SUPABASE_URL?.trim();
const SUPABASE_ANON_KEY = process.env.STAGING_SUPABASE_ANON_KEY?.trim();
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY?.trim();
const EMAIL = process.env.TEST_USER_EMAIL?.trim();
const PASSWORD = process.env.TEST_USER_PASSWORD?.trim();

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !EMAIL || !PASSWORD) {
  console.error(
    [
      "Missing required explicit staging environment variables.",
      "This script intentionally does NOT load .env.local to avoid hitting production.",
      "Required: STAGING_SUPABASE_URL, STAGING_SUPABASE_ANON_KEY, TEST_USER_EMAIL, TEST_USER_PASSWORD",
    ].join("\n")
  );
  process.exit(2);
}

if (SUPABASE_URL.includes(PRODUCTION_PROJECT_REF)) {
  console.error(
    `REFUSED: STAGING_SUPABASE_URL points to production (${PRODUCTION_PROJECT_REF}). Run against local Supabase or a staging project.`
  );
  process.exit(2);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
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
console.log(`Target: ${SUPABASE_URL}`);
console.log(`Signed in as ${uid} using anon/publishable key.\n`);

const results = [];

async function assertPermissionDenied42501(name, fn, { allowRpcHidden = false } = {}) {
  const { error } = await fn();
  const code = error?.code ?? null;
  const isStrictDenied =
    code === "42501" || (allowRpcHidden && code === "PGRST202");

  results.push({
    check: name,
    expected: allowRpcHidden ? "42501 / PGRST202" : "42501",
    actual: error
      ? `${code ?? "NO_CODE"}: ${error.message}`
      : "ALLOWED (VULNERABLE!)",
    pass: isStrictDenied,
  });
}

async function assertAllowed(name, fn) {
  const { error } = await fn();
  const allowed = !error;
  results.push({
    check: name,
    expected: "ALLOWED",
    actual: allowed
      ? "ALLOWED"
      : `FAILED (${error.code ?? "err"}: ${error.message})`,
    pass: allowed,
  });
}

// 1. SEC-01: Forge cefr_level directly
await assertPermissionDenied42501(
  "SEC-01a: UPDATE profiles.cefr_level = 'C2'",
  () => supabase.from("profiles").update({ cefr_level: "C2" }).eq("id", uid)
);

// 2. SEC-01: Forge cefr_level_source directly
await assertPermissionDenied42501(
  "SEC-01b: UPDATE profiles.cefr_level_source",
  () =>
    supabase
      .from("profiles")
      .update({ cefr_level_source: "verified_exam" })
      .eq("id", uid)
);

// 3. SEC-02: Insert forged completed practice_sessions
await assertPermissionDenied42501(
  "SEC-02a: INSERT forged practice_sessions (100/100)",
  () =>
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
await assertPermissionDenied42501(
  "SEC-02b: INSERT forged lesson_completions (100%)",
  () =>
    supabase.from("lesson_completions").insert({
      user_id: uid,
      unit_slug: "u01-forged",
      cefr_band: "C2",
      drill_score: 100,
      attempts_count: 1,
    })
);

// 5. SEC-02: Insert forged cefr_assessments
await assertPermissionDenied42501(
  "SEC-02c: INSERT forged cefr_assessments (C2)",
  () =>
    supabase.from("cefr_assessments").insert({
      user_id: uid,
      source: "internal_placement",
      assigned_level: "C2",
      overall_score: 100,
      summary_feedback: "Forged",
    })
);

// 6. SEC-02: Insert forged session_turns
await assertPermissionDenied42501(
  "SEC-02d: INSERT forged session_turns",
  () =>
    supabase.from("session_turns").insert({
      session_id: "00000000-0000-4000-8000-000000000000",
      user_id: uid,
      turn_index: 99,
      actor: "user",
      input_modality: "text",
      content: "forged",
    })
);

// 7. SEC-02: Insert forged srs_review_logs (inflates practice days & review gate)
await assertPermissionDenied42501(
  "SEC-02e: INSERT forged srs_review_logs",
  () =>
    supabase.from("srs_review_logs").insert({
      item_id: "00000000-0000-4000-8000-000000000000",
      user_id: uid,
      exercise_type: "rephrase_professional",
      prompt_shown: "forged",
      user_answer: "forged",
      grade: 5,
      feedback: "forged",
      previous_interval: 1,
      new_interval: 6,
      new_ease_factor: 2.5,
    })
);

// 8. SEC-02: Update error_vault_items.is_mastered directly
await assertPermissionDenied42501(
  "SEC-02f: UPDATE error_vault_items.is_mastered = true",
  () =>
    supabase
      .from("error_vault_items")
      .update({ is_mastered: true })
      .eq("user_id", uid)
);

// 9. SEC-03: Call legacy record_cefr_exam_attempt directly
await assertPermissionDenied42501(
  "SEC-03a: RPC record_cefr_exam_attempt (100/100)",
  () =>
    supabase.rpc("record_cefr_exam_attempt", {
      p_target_level: "C2",
      p_reading_score: 100,
      p_listening_score: 100,
      p_writing_score: 100,
      p_speaking_score: 100,
      p_ef_set_equivalent: 99,
      p_speaking_modality: "voice",
    }),
  { allowRpcHidden: true }
);

// 10. SEC-03: Call new server-only RPC directly as authenticated
await assertPermissionDenied42501(
  "SEC-03b: RPC record_cefr_exam_attempt_server",
  () =>
    supabase.rpc("record_cefr_exam_attempt_server", {
      p_user_id: uid,
      p_target_level: "C2",
      p_reading_score: 100,
      p_listening_score: 100,
      p_writing_score: 100,
      p_speaking_score: 100,
      p_ef_set_equivalent: 99,
      p_speaking_modality: "voice",
    }),
  { allowRpcHidden: true }
);

// 11. SEC-02g: Call server-only Vault RPC directly as authenticated
await assertPermissionDenied42501(
  "SEC-02g: RPC upsert_error_vault_item_server",
  () =>
    supabase.rpc("upsert_error_vault_item_server", {
      p_user_id: uid,
      p_pattern_key: "forged_pattern",
      p_fingerprint: "forged_fp",
      p_category: "grammar",
      p_original_phrase: "forged",
      p_corrected_phrase: "fixed",
      p_explanation: "forged",
    }),
  { allowRpcHidden: true }
);

// 12. SEC-08: Direct INSERT into legal_acceptances (forge consent / timestamp / version)
await assertPermissionDenied42501(
  "SEC-08a: INSERT forged legal_acceptances",
  () =>
    supabase.from("legal_acceptances").insert({
      user_id: uid,
      consent_type: "terms",
      document_version: "1999-01-01",
      accepted_at: "1999-01-01T00:00:00.000Z",
    })
);

// 13. SEC-08: Direct UPDATE of legal_acceptances
await assertPermissionDenied42501(
  "SEC-08b: UPDATE legal_acceptances.document_version",
  () =>
    supabase
      .from("legal_acceptances")
      .update({ document_version: "1999-01-01" })
      .eq("user_id", uid)
);

// 14. SEC-08: Direct DELETE of legal_acceptances
await assertPermissionDenied42501(
  "SEC-08c: DELETE legal_acceptances",
  () => supabase.from("legal_acceptances").delete().eq("user_id", uid)
);

// 15. Positive control: user can SELECT own legal_acceptances (may be empty)
await assertAllowed("SEC-08d: SELECT own legal_acceptances", () =>
  supabase
    .from("legal_acceptances")
    .select("id, consent_type, document_version, accepted_at")
    .eq("user_id", uid)
);

// 16. Positive control: legitimate user preference update still works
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

// PR4: anon clients cannot consume the AI quota RPC.
{
  const { error } = await anonClient.rpc("consume_daily_quota", {
    p_daily_limit: 200,
    p_tokens_delta: 0,
    p_is_speech: false,
  });
  const code = error?.code ?? null;
  results.push({
    check: "COST-01c: anon RPC consume_daily_quota",
    expected: "42501 / PGRST202",
    actual: error ? `${code ?? "NO_CODE"}: ${error.message}` : "ALLOWED (VULNERABLE!)",
    pass: code === "42501" || code === "PGRST202",
  });
}

// PR4: authenticated clients cannot consume or raise the AI quota RPC.
await assertPermissionDenied42501(
  "COST-01: RPC consume_daily_quota",
  () =>
    supabase.rpc("consume_daily_quota", {
      p_daily_limit: 200,
      p_tokens_delta: 0,
      p_is_speech: false,
    }),
  { allowRpcHidden: true }
);

await assertPermissionDenied42501(
  "COST-01b: RPC consume_daily_quota_server",
  () =>
    supabase.rpc("consume_daily_quota_server", {
      p_user_id: uid,
      p_tokens_delta: 0,
      p_is_speech: false,
    }),
  { allowRpcHidden: true }
);

// PR3: members must not read invite_code from the organizations table.
{
  const { data, error } = await supabase
    .from("organizations")
    .select("invite_code")
    .limit(1);
  const denied = error?.code === "42501" || error?.code === "42703";
  results.push({
    check: "SEC-05: member SELECT organizations.invite_code",
    expected: "42501 / 42703",
    actual: error
      ? `${error.code ?? "NO_CODE"}: ${error.message}`
      : `ALLOWED ${JSON.stringify(data)}`,
    pass: denied,
  });
}

// PR2: a signed-in user must not be able to rewrite organization ownership.
await assertPermissionDenied42501(
  "SEC-04a: UPDATE organizations.created_by",
  () =>
    supabase
      .from("organizations")
      .update({ created_by: uid })
      .neq("id", "00000000-0000-4000-8000-000000000000")
);

// 0017: verify migrations explicitly grant service_role table privileges
// (local Docker Supabase grants all by default, which can hide missing grants
// on hosted Supabase where postgres default ACLs omit SELECT/INSERT/UPDATE/DELETE).
{
  const migrationsDir = path.join(process.cwd(), "supabase", "migrations");
  const allMigrationSql = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => fs.readFileSync(path.join(migrationsDir, file), "utf8"))
    .join("\n")
    .toLowerCase();

  const requiredServiceRoleGrants = [
    { table: "legal_acceptances", privileges: ["select", "insert"] },
    { table: "ai_quota_settings", privileges: ["select"] },
    { table: "organization_invitations", privileges: ["select"] },
    { table: "organization_join_attempts", privileges: ["select"] },
    { table: "profiles", privileges: ["select", "insert", "update"] },
    { table: "cefr_assessments", privileges: ["select", "insert"] },
    { table: "practice_sessions", privileges: ["select", "insert", "update", "delete"] },
    { table: "session_turns", privileges: ["select", "insert"] },
    { table: "error_vault_items", privileges: ["select", "insert", "update"] },
    { table: "srs_review_logs", privileges: ["select", "insert"] },
  ];

  const missing = [];
  for (const req of requiredServiceRoleGrants) {
    const grantPattern = new RegExp(
      `grant\\s+([^;]+?)\\s+on\\s+(?:table\\s+)?public\\.${req.table}\\s+to\\s+service_role\\b`,
      "g"
    );
    const granted = new Set();
    for (const match of allMigrationSql.matchAll(grantPattern)) {
      for (const token of match[1].split(",")) {
        granted.add(token.trim());
      }
    }
    for (const priv of req.privileges) {
      if (!granted.has(priv) && !granted.has("all") && !granted.has("all privileges")) {
        missing.push(`${req.table}:${priv}`);
      }
    }
  }

  results.push({
    check: "0017: explicit SQL service_role grants in migrations",
    expected: "0 missing",
    actual: missing.length === 0 ? "ALL EXPLICIT" : `MISSING: ${missing.join(", ")}`,
    pass: missing.length === 0,
  });
}

// 0017 live probe: when STAGING_SUPABASE_SERVICE_ROLE_KEY is supplied, verify
// service_role actually passes PostgREST privilege checks (not 42501).
if (SUPABASE_SERVICE_ROLE_KEY) {
  const serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  for (const table of [
    "legal_acceptances",
    "ai_quota_settings",
    "organization_invitations",
    "organization_join_attempts",
    "profiles",
    "cefr_assessments",
    "practice_sessions",
    "session_turns",
    "error_vault_items",
    "srs_review_logs",
  ]) {
    await assertAllowed(`0017 live: service_role SELECT ${table}`, () =>
      serviceClient.from(table).select("*").limit(1)
    );
  }

  // Probe INSERT privilege on legal_acceptances without writing a row:
  // PostgreSQL checks table ACL (42501) before CHECK constraints / triggers.
  {
    const { error } = await serviceClient.from("legal_acceptances").insert({
      user_id: uid,
      consent_type: "terms",
      document_version: "bad",
      org_id: null,
    });
    const code = error?.code ?? null;
    const hasInsertPriv = code !== "42501" && error !== null;
    results.push({
      check: "0017 live: service_role INSERT privilege on legal_acceptances",
      expected: "non-42501 constraint/trigger error",
      actual: error
        ? `${code ?? "NO_CODE"}: ${error.message}`
        : "UNEXPECTED_INSERT",
      pass: hasInsertPriv,
    });
  }
}

console.table(results);

const failed = results.filter((r) => !r.pass);
await supabase.auth.signOut();

if (failed.length > 0) {
  console.error(`\nFAILED: ${failed.length} integrity check(s) did not pass.`);
  process.exit(1);
}

console.log("\nALL STRICT RLS, METRICS & LEGAL ACCEPTANCE INTEGRITY CHECKS PASSED.");
