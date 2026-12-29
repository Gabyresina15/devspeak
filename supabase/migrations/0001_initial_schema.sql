-- ============================================================================
-- DevSpeak — Initial Database Schema, Atomic RPCs, Indexes & Strict RLS
-- Migration: 0001_initial_schema.sql
-- Target: Supabase PostgreSQL 15+
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Domain Enums
-- ----------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type where typname = 'cefr_level') then
    create type public.cefr_level as enum ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');
  end if;

  if not exists (select 1 from pg_type where typname = 'dev_role') then
    create type public.dev_role as enum (
      'frontend',
      'backend',
      'full_stack',
      'mobile',
      'devops',
      'data_ai'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'assessment_source') then
    create type public.assessment_source as enum ('ef_set', 'internal_placement');
  end if;

  if not exists (select 1 from pg_type where typname = 'module_type') then
    create type public.module_type as enum (
      'standup',
      'pr_review',
      'pair_bug_triage',
      'interview_hr',
      'interview_star',
      'interview_system_design',
      'async_slack',
      'async_pr',
      'async_ticket',
      'async_rfc',
      'speaking_drill'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'error_category') then
    create type public.error_category as enum (
      'grammar',
      'vocabulary',
      'false_friend',
      'phrasing',
      'pronunciation_tip'
    );
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

-- 2.1 User Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  dev_role public.dev_role not null default 'full_stack',
  cefr_level public.cefr_level,
  spanish_support_enabled boolean not null default true,
  tts_speed numeric(3,2) not null default 1.00
    check (tts_speed >= 0.50 and tts_speed <= 1.50),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_practice_date date,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.2 CEFR Assessments History (EF SET imports + Internal Placement runs)
create table if not exists public.cefr_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source public.assessment_source not null,
  assigned_level public.cefr_level not null,
  reading_score smallint
    check (reading_score is null or (reading_score between 0 and 100)),
  listening_score smallint
    check (listening_score is null or (listening_score between 0 and 100)),
  speaking_score smallint
    check (speaking_score is null or (speaking_score between 0 and 100)),
  writing_score smallint
    check (writing_score is null or (writing_score between 0 and 100)),
  overall_score smallint
    check (overall_score is null or (overall_score between 0 and 100)),
  summary_feedback text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 2.3 Practice Sessions (Roleplay, Async Workspace & Speaking Drills)
create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  module public.module_type not null,
  cefr_level_at_session public.cefr_level not null,
  dev_role_at_session public.dev_role not null,
  scenario_title text not null,
  scenario_prompt jsonb not null default '{}'::jsonb,
  status text not null default 'active'
    check (status in ('active', 'completed', 'abandoned')),
  clarity_score smallint
    check (clarity_score is null or (clarity_score between 0 and 100)),
  grammar_score smallint
    check (grammar_score is null or (grammar_score between 0 and 100)),
  naturalness_score smallint
    check (naturalness_score is null or (naturalness_score between 0 and 100)),
  vocabulary_score smallint
    check (vocabulary_score is null or (vocabulary_score between 0 and 100)),
  evaluation_report jsonb,
  duration_seconds integer
    check (duration_seconds is null or duration_seconds >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.4 Session Turns (user_id denormalized for O(1) RLS verification)
create table if not exists public.session_turns (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  turn_index smallint not null check (turn_index >= 0),
  actor text not null check (actor in ('user', 'assistant', 'system')),
  input_modality text not null default 'text'
    check (input_modality in ('text', 'voice')),
  content text not null,
  structured_feedback jsonb,
  created_at timestamptz not null default now(),
  unique (session_id, turn_index)
);

-- 2.5 Error Vault & Spaced Repetition Items (Semantic pattern_key deduplication)
create table if not exists public.error_vault_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source_session_id uuid references public.practice_sessions(id) on delete set null,
  pattern_key text not null,
  fingerprint text not null,
  category public.error_category not null,
  original_phrase text not null,
  corrected_phrase text not null,
  explanation text not null,
  technical_context text,
  recurrence_count integer not null default 1 check (recurrence_count >= 1),
  ease_factor numeric(4,2) not null default 2.50
    check (ease_factor >= 1.30 and ease_factor <= 4.00),
  interval_days integer not null default 0 check (interval_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  next_review_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  is_mastered boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, fingerprint)
);

-- 2.6 Active SRS Review Audit Logs
create table if not exists public.srs_review_logs (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.error_vault_items(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_type text not null
    check (exercise_type in ('cloze_technical', 'rephrase_professional', 'translate_context')),
  prompt_shown text not null,
  user_answer text not null,
  grade smallint not null check (grade between 0 and 5),
  feedback text,
  previous_interval integer not null,
  new_interval integer not null,
  new_ease_factor numeric(4,2) not null,
  reviewed_at timestamptz not null default now()
);

-- 2.7 Serverless Per-User Daily Quotas
create table if not exists public.daily_usage_quotas (
  user_id uuid not null references public.profiles(id) on delete cascade,
  usage_date date not null default current_date,
  ai_requests_count integer not null default 0 check (ai_requests_count >= 0),
  speech_requests_count integer not null default 0 check (speech_requests_count >= 0),
  tokens_estimated integer not null default 0 check (tokens_estimated >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------

create index if not exists idx_cefr_assessments_user_created
  on public.cefr_assessments (user_id, created_at desc);

create index if not exists idx_practice_sessions_user_created
  on public.practice_sessions (user_id, created_at desc);

create index if not exists idx_practice_sessions_user_status
  on public.practice_sessions (user_id, status);

create index if not exists idx_session_turns_session_turn
  on public.session_turns (session_id, turn_index);

create index if not exists idx_session_turns_user_id
  on public.session_turns (user_id);

create index if not exists idx_error_vault_due_queue
  on public.error_vault_items (user_id, next_review_at asc, recurrence_count desc)
  where not is_mastered;

create index if not exists idx_error_vault_category_recurrence
  on public.error_vault_items (user_id, category, recurrence_count desc);

create index if not exists idx_srs_review_logs_user_reviewed
  on public.srs_review_logs (user_id, reviewed_at desc);

-- ----------------------------------------------------------------------------
-- 4. Triggers & Helper Functions
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_practice_sessions_updated_at on public.practice_sessions;
create trigger trg_practice_sessions_updated_at
  before update on public.practice_sessions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_error_vault_items_updated_at on public.error_vault_items;
create trigger trg_error_vault_items_updated_at
  before update on public.error_vault_items
  for each row execute function public.set_updated_at();

drop trigger if exists trg_daily_usage_quotas_updated_at on public.daily_usage_quotas;
create trigger trg_daily_usage_quotas_updated_at
  before update on public.daily_usage_quotas
  for each row execute function public.set_updated_at();

-- Auto-provision profile on Supabase Auth sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_display_name text;
begin
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'user_name'), ''),
    split_part(coalesce(new.email, 'developer'), '@', 1)
  );

  insert into public.profiles (id, display_name, dev_role)
  values (new.id, v_display_name, 'full_stack')
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Atomic daily quota consumption (SECURITY INVOKER respects RLS)
create or replace function public.consume_daily_quota(
  p_daily_limit integer default 60,
  p_tokens_delta integer default 0,
  p_is_speech boolean default false
)
returns table (
  allowed boolean,
  current_count integer,
  remaining integer
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.daily_usage_quotas (
    user_id,
    usage_date,
    ai_requests_count,
    speech_requests_count,
    tokens_estimated
  )
  values (
    v_uid,
    current_date,
    0,
    0,
    0
  )
  on conflict (user_id, usage_date) do nothing;

  update public.daily_usage_quotas
  set
    ai_requests_count = ai_requests_count + case when p_is_speech then 0 else 1 end,
    speech_requests_count = speech_requests_count + case when p_is_speech then 1 else 0 end,
    tokens_estimated = tokens_estimated + greatest(0, p_tokens_delta)
  where user_id = v_uid
    and usage_date = current_date
    and (
      case
        when p_is_speech then speech_requests_count < p_daily_limit
        else ai_requests_count < p_daily_limit
      end
    )
  returning
    case when p_is_speech then speech_requests_count else ai_requests_count end
  into v_count;

  if v_count is null then
    select
      case when p_is_speech then q.speech_requests_count else q.ai_requests_count end
    into v_count
    from public.daily_usage_quotas q
    where q.user_id = v_uid and q.usage_date = current_date;

    return query select false, coalesce(v_count, p_daily_limit), 0;
  else
    return query select true, v_count, greatest(0, p_daily_limit - v_count);
  end if;
end;
$$;

-- Atomic semantic error upsert (increments recurrence_count on fingerprint collision)
create or replace function public.upsert_error_vault_item(
  p_pattern_key text,
  p_fingerprint text,
  p_category public.error_category,
  p_original_phrase text,
  p_corrected_phrase text,
  p_explanation text,
  p_technical_context text default null,
  p_source_session_id uuid default null
)
returns public.error_vault_items
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.error_vault_items;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.error_vault_items (
    user_id,
    source_session_id,
    pattern_key,
    fingerprint,
    category,
    original_phrase,
    corrected_phrase,
    explanation,
    technical_context,
    recurrence_count,
    next_review_at,
    last_seen_at
  )
  values (
    v_uid,
    p_source_session_id,
    p_pattern_key,
    p_fingerprint,
    p_category,
    p_original_phrase,
    p_corrected_phrase,
    p_explanation,
    p_technical_context,
    1,
    now(),
    now()
  )
  on conflict (user_id, fingerprint) do update
  set
    source_session_id = coalesce(excluded.source_session_id, public.error_vault_items.source_session_id),
    pattern_key = excluded.pattern_key,
    original_phrase = excluded.original_phrase,
    corrected_phrase = excluded.corrected_phrase,
    explanation = excluded.explanation,
    technical_context = coalesce(excluded.technical_context, public.error_vault_items.technical_context),
    recurrence_count = public.error_vault_items.recurrence_count + 1,
    ease_factor = greatest(1.30, public.error_vault_items.ease_factor - 0.15),
    repetitions = 0,
    interval_days = 0,
    is_mastered = false,
    next_review_at = now(),
    last_seen_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. Strict Row Level Security (ENABLE + FORCE on every user table)
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

alter table public.cefr_assessments enable row level security;
alter table public.cefr_assessments force row level security;

alter table public.practice_sessions enable row level security;
alter table public.practice_sessions force row level security;

alter table public.session_turns enable row level security;
alter table public.session_turns force row level security;

alter table public.error_vault_items enable row level security;
alter table public.error_vault_items force row level security;

alter table public.srs_review_logs enable row level security;
alter table public.srs_review_logs force row level security;

alter table public.daily_usage_quotas enable row level security;
alter table public.daily_usage_quotas force row level security;

-- Profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- CEFR assessments policies (immutable audit log: select + insert)
drop policy if exists "cefr_assessments_select_own" on public.cefr_assessments;
create policy "cefr_assessments_select_own"
  on public.cefr_assessments for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "cefr_assessments_insert_own" on public.cefr_assessments;
create policy "cefr_assessments_insert_own"
  on public.cefr_assessments for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Practice sessions policies
drop policy if exists "practice_sessions_select_own" on public.practice_sessions;
create policy "practice_sessions_select_own"
  on public.practice_sessions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "practice_sessions_insert_own" on public.practice_sessions;
create policy "practice_sessions_insert_own"
  on public.practice_sessions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "practice_sessions_update_own" on public.practice_sessions;
create policy "practice_sessions_update_own"
  on public.practice_sessions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "practice_sessions_delete_own" on public.practice_sessions;
create policy "practice_sessions_delete_own"
  on public.practice_sessions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Session turns policies
drop policy if exists "session_turns_select_own" on public.session_turns;
create policy "session_turns_select_own"
  on public.session_turns for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "session_turns_insert_own" on public.session_turns;
create policy "session_turns_insert_own"
  on public.session_turns for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Error vault items policies
drop policy if exists "error_vault_items_select_own" on public.error_vault_items;
create policy "error_vault_items_select_own"
  on public.error_vault_items for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "error_vault_items_insert_own" on public.error_vault_items;
create policy "error_vault_items_insert_own"
  on public.error_vault_items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "error_vault_items_update_own" on public.error_vault_items;
create policy "error_vault_items_update_own"
  on public.error_vault_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "error_vault_items_delete_own" on public.error_vault_items;
create policy "error_vault_items_delete_own"
  on public.error_vault_items for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- SRS review logs policies
drop policy if exists "srs_review_logs_select_own" on public.srs_review_logs;
create policy "srs_review_logs_select_own"
  on public.srs_review_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "srs_review_logs_insert_own" on public.srs_review_logs;
create policy "srs_review_logs_insert_own"
  on public.srs_review_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Daily usage quotas policies (no delete allowed from client)
drop policy if exists "daily_usage_quotas_select_own" on public.daily_usage_quotas;
create policy "daily_usage_quotas_select_own"
  on public.daily_usage_quotas for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "daily_usage_quotas_insert_own" on public.daily_usage_quotas;
create policy "daily_usage_quotas_insert_own"
  on public.daily_usage_quotas for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "daily_usage_quotas_update_own" on public.daily_usage_quotas;
create policy "daily_usage_quotas_update_own"
  on public.daily_usage_quotas for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. Privileges (RLS only filters rows; roles still need GRANTs).
--    Also applied by 0002_fix_grants_and_rls.sql for already-deployed projects.
-- ----------------------------------------------------------------------------
grant usage on schema public to authenticated;

revoke all on table public.profiles, public.cefr_assessments, public.practice_sessions,
  public.session_turns, public.error_vault_items, public.srs_review_logs,
  public.daily_usage_quotas from anon, public;

grant select, insert, update         on table public.profiles           to authenticated;
grant select, insert                 on table public.cefr_assessments   to authenticated;
grant select, insert, update, delete on table public.practice_sessions  to authenticated;
grant select, insert                 on table public.session_turns      to authenticated;
grant select, insert, update, delete on table public.error_vault_items  to authenticated;
grant select, insert                 on table public.srs_review_logs    to authenticated;
grant select, insert, update         on table public.daily_usage_quotas to authenticated;

revoke execute on function public.consume_daily_quota(integer, integer, boolean) from public, anon;
grant  execute on function public.consume_daily_quota(integer, integer, boolean) to authenticated;
revoke execute on function public.upsert_error_vault_item(text, text, public.error_category, text, text, text, text, uuid) from public, anon;
grant  execute on function public.upsert_error_vault_item(text, text, public.error_category, text, text, text, text, uuid) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
