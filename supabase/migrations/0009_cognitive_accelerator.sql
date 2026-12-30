-- ============================================================================
-- DevSpeak v9 — 0009_cognitive_accelerator.sql
-- Cognitive Psychology & SLA Retention Accelerator:
--   1. `error_vault_items`: FSRS DSR memory state (`fsrs_stability`,
--      `fsrs_difficulty`) + `hypercorrection_count` for high-confidence error
--      blind-spot tracking (Metcalfe Hypercorrection Effect).
--   2. `srs_review_logs`: `confidence_level` ('guess' | 'unsure' | 'confident')
--      + `triggered_hypercorrection` telemetry.
--   3. `saved_chunks`: Active recall SRS columns (`next_review_at`,
--      `last_reviewed_at`, `stability_days`) turning static i+1 Work Chunks
--      into retrievable active-recall items.
--   4. `profiles`: Gollwitzer Implementation Intention columns
--      (`study_trigger_if`, `study_trigger_then`) with explicit column-level
--      INSERT/UPDATE grants preserving v5 XP/streak protection.
--
-- Does NOT modify 0001–0008. Idempotent: safe to run multiple times.
-- ============================================================================

-- 1. FSRS DSR & Hypercorrection columns on `public.error_vault_items`
alter table public.error_vault_items
  add column if not exists fsrs_stability numeric(8,3) not null default 0
    check (fsrs_stability >= 0),
  add column if not exists fsrs_difficulty numeric(4,2) not null default 5.50
    check (fsrs_difficulty between 1.00 and 10.00),
  add column if not exists hypercorrection_count integer not null default 0
    check (hypercorrection_count >= 0);

-- Backfill initial FSRS stability from existing interval_days where needed
update public.error_vault_items
set fsrs_stability = greatest(interval_days::numeric, 0)
where fsrs_stability = 0 and interval_days > 0;

-- 2. Metacognitive confidence & hypercorrection audit on `public.srs_review_logs`
alter table public.srs_review_logs
  add column if not exists confidence_level text not null default 'confident'
    check (confidence_level in ('guess', 'unsure', 'confident')),
  add column if not exists triggered_hypercorrection boolean not null default false;

-- 3. Active recall scheduling on `public.saved_chunks`
alter table public.saved_chunks
  add column if not exists next_review_at timestamptz not null default now(),
  add column if not exists last_reviewed_at timestamptz,
  add column if not exists stability_days numeric(8,3) not null default 0
    check (stability_days >= 0);

create index if not exists idx_saved_chunks_user_due
  on public.saved_chunks (user_id, next_review_at asc);

-- 4. Gollwitzer Implementation Intentions (`If -> Then`) on `public.profiles`
alter table public.profiles
  add column if not exists study_trigger_if text
    check (study_trigger_if is null or char_length(study_trigger_if) <= 160),
  add column if not exists study_trigger_then text
    check (study_trigger_then is null or char_length(study_trigger_then) <= 160);

-- Preserve v5 column-level privilege boundary (never grant direct client
-- writes to total_xp, weekly_xp, current_streak, or streak_freeze_*)
grant insert (
  study_trigger_if,
  study_trigger_then
) on table public.profiles to authenticated;

grant update (
  study_trigger_if,
  study_trigger_then
) on table public.profiles to authenticated;
