-- ============================================================================
-- DevSpeak v8 — 0008_cefr_promotion_exams.sql
-- Official 4-Skill Non-Compensatory CEFR Level-Up Mastery Exams:
--   1. `public.cefr_exam_attempts` (ENABLE + FORCE RLS, SELECT-only for
--      `authenticated`, zero direct INSERT/UPDATE/DELETE/TRUNCATE).
--   2. `public.record_cefr_exam_attempt(...)` SECURITY DEFINER RPC:
--      - Enforces active 48-hour cooldown after a failed attempt.
--      - Validates `from_level -> target_level` is strictly +1 CEFR step from
--        the user's current `profiles.cefr_level`.
--      - Re-computes non-compensatory pass/fail INSIDE SQL:
--        overall >= 75 AND reading >= 70 AND listening >= 65
--        AND writing >= 65 AND speaking >= 65.
--      - On PASS: atomically promotes `profiles.cefr_level`, recalibrates
--        default scaffolding/TTS speed, and records an official assessment in
--        `cefr_assessments`.
--      - On FAIL: sets `cooldown_until = now() + interval '48 hours'`.
--
-- Does NOT modify 0001–0007. Idempotent: safe to run multiple times.
-- ============================================================================

create table if not exists public.cefr_exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  from_level public.cefr_level not null,
  target_level public.cefr_level not null,
  reading_score smallint not null check (reading_score between 0 and 100),
  listening_score smallint not null check (listening_score between 0 and 100),
  writing_score smallint not null check (writing_score between 0 and 100),
  speaking_score smallint not null check (speaking_score between 0 and 100),
  overall_score smallint not null check (overall_score between 0 and 100),
  ef_set_equivalent smallint not null check (ef_set_equivalent between 0 and 100),
  passed boolean not null,
  blocking_skills text[] not null default '{}'::text[],
  speaking_modality text not null default 'text'
    check (speaking_modality in ('voice', 'text')),
  cooldown_until timestamptz,
  diagnostic_report jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_cefr_exam_attempts_user_created
  on public.cefr_exam_attempts (user_id, created_at desc);

alter table public.cefr_exam_attempts enable row level security;
alter table public.cefr_exam_attempts force row level security;

drop policy if exists "cefr_exam_attempts_select_own" on public.cefr_exam_attempts;
create policy "cefr_exam_attempts_select_own"
  on public.cefr_exam_attempts for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Strictly read-only for clients; all inserts/promotions happen via SECURITY DEFINER RPC
revoke all on table public.cefr_exam_attempts from anon, public, authenticated;
grant select on table public.cefr_exam_attempts to authenticated;

create or replace function public.record_cefr_exam_attempt(
  p_target_level public.cefr_level,
  p_reading_score integer,
  p_listening_score integer,
  p_writing_score integer,
  p_speaking_score integer,
  p_ef_set_equivalent integer,
  p_speaking_modality text,
  p_diagnostic_report jsonb default '{}'::jsonb
)
returns table (
  out_attempt_id uuid,
  out_from_level public.cefr_level,
  out_target_level public.cefr_level,
  out_overall_score integer,
  out_passed boolean,
  out_blocking_skills text[],
  out_cooldown_until timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_profile public.profiles%rowtype;
  v_expected_next public.cefr_level;
  v_reading integer := least(greatest(coalesce(p_reading_score, 0), 0), 100);
  v_listening integer := least(greatest(coalesce(p_listening_score, 0), 0), 100);
  v_writing integer := least(greatest(coalesce(p_writing_score, 0), 0), 100);
  v_speaking integer := least(greatest(coalesce(p_speaking_score, 0), 0), 100);
  v_ef_equiv integer := least(greatest(coalesce(p_ef_set_equivalent, 0), 0), 100);
  v_overall integer;
  v_blocking text[] := '{}'::text[];
  v_passed boolean;
  v_cooldown timestamptz := null;
  v_active_cooldown timestamptz;
  v_attempt_id uuid;
  v_modality text := case when p_speaking_modality = 'voice' then 'voice' else 'text' end;
  v_new_spanish_default boolean;
  v_new_tts_speed numeric(3,2);
  v_distinct_days integer := 0;
  v_completed_sessions integer := 0;
  v_vault_activity integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_profile
  from public.profiles as p
  where p.id = v_uid
  for update;

  if v_profile.id is null or v_profile.cefr_level is null then
    raise exception 'Complete CEFR onboarding before taking a promotion exam';
  end if;

  v_expected_next := case v_profile.cefr_level
    when 'A1' then 'A2'::public.cefr_level
    when 'A2' then 'B1'::public.cefr_level
    when 'B1' then 'B2'::public.cefr_level
    when 'B2' then 'C1'::public.cefr_level
    when 'C1' then 'C2'::public.cefr_level
    else null
  end;

  if v_expected_next is null then
    raise exception 'Already certified at the highest CEFR band (C2)';
  end if;

  if p_target_level <> v_expected_next then
    raise exception 'Invalid promotion target: expected % from %', v_expected_next, v_profile.cefr_level;
  end if;

  -- Enforce 48-hour cooldown after a failed attempt
  select max(a.cooldown_until)
  into v_active_cooldown
  from public.cefr_exam_attempts as a
  where a.user_id = v_uid
    and a.passed = false
    and a.cooldown_until is not null
    and a.cooldown_until > now();

  if v_active_cooldown is not null then
    raise exception 'Exam cooldown active until %', v_active_cooldown;
  end if;

  -- Enforce longitudinal anti-cramming Mastery Gates inside SQL so direct
  -- PostgREST RPC calls cannot bypass the 5-day / 4-session / 3-SRS rules
  select count(*)
  into v_distinct_days
  from (
    select to_char(coalesce(ps.completed_at, ps.created_at) at time zone 'UTC', 'YYYY-MM-DD') as d
    from public.practice_sessions as ps
    where ps.user_id = v_uid and ps.status = 'completed'
    union
    select to_char(lc.completed_at at time zone 'UTC', 'YYYY-MM-DD') as d
    from public.lesson_completions as lc
    where lc.user_id = v_uid
    union
    select to_char(sr.reviewed_at at time zone 'UTC', 'YYYY-MM-DD') as d
    from public.srs_review_logs as sr
    where sr.user_id = v_uid
    union
    select to_char(dq.usage_date, 'YYYY-MM-DD') as d
    from public.daily_usage_quotas as dq
    where dq.user_id = v_uid
  ) as activity_dates;

  if v_distinct_days < 5 then
    raise exception 'Longitudinal Mastery Gate incomplete: % of 5 distinct practice days recorded', v_distinct_days;
  end if;

  select count(*)
  into v_completed_sessions
  from public.practice_sessions as ps
  where ps.user_id = v_uid
    and ps.status = 'completed';

  if v_completed_sessions < 4 then
    raise exception 'Session Mastery Gate incomplete: % of 4 completed sessions recorded', v_completed_sessions;
  end if;

  select
    (select count(*) from public.srs_review_logs as sr where sr.user_id = v_uid) +
    (select count(*) from public.error_vault_items as ev where ev.user_id = v_uid and ev.is_mastered = true)
  into v_vault_activity;

  if v_vault_activity < 3 then
    raise exception 'Spaced Repetition Mastery Gate incomplete: % of 3 reviews/mastered items recorded', v_vault_activity;
  end if;

  v_overall := round((v_reading + v_listening + v_writing + v_speaking)::numeric / 4.0)::integer;

  -- Non-compensatory CEFR minimum skill floors
  if v_reading < 70 then
    v_blocking := array_append(v_blocking, 'reading');
  end if;
  if v_listening < 65 then
    v_blocking := array_append(v_blocking, 'listening');
  end if;
  if v_writing < 65 then
    v_blocking := array_append(v_blocking, 'writing');
  end if;
  if v_speaking < 65 then
    v_blocking := array_append(v_blocking, 'speaking');
  end if;
  if v_overall < 75 then
    v_blocking := array_append(v_blocking, 'overall');
  end if;

  v_passed := (array_length(v_blocking, 1) is null);

  if not v_passed then
    v_cooldown := now() + interval '48 hours';
  end if;

  insert into public.cefr_exam_attempts (
    user_id,
    from_level,
    target_level,
    reading_score,
    listening_score,
    writing_score,
    speaking_score,
    overall_score,
    ef_set_equivalent,
    passed,
    blocking_skills,
    speaking_modality,
    cooldown_until,
    diagnostic_report
  )
  values (
    v_uid,
    v_profile.cefr_level,
    p_target_level,
    v_reading,
    v_listening,
    v_writing,
    v_speaking,
    v_overall,
    v_ef_equiv,
    v_passed,
    v_blocking,
    v_modality,
    v_cooldown,
    coalesce(p_diagnostic_report, '{}'::jsonb)
  )
  returning id into v_attempt_id;

  if v_passed then
    v_new_spanish_default := p_target_level in ('A1', 'A2');
    v_new_tts_speed := case
      when p_target_level in ('A1', 'A2') then 0.85
      when p_target_level in ('B1', 'B2') then 1.00
      else 1.05
    end;

    update public.profiles as p
    set
      cefr_level = p_target_level,
      spanish_support_enabled = v_new_spanish_default,
      tts_speed = v_new_tts_speed
    where p.id = v_uid;

    insert into public.cefr_assessments (
      user_id,
      source,
      assigned_level,
      reading_score,
      listening_score,
      speaking_score,
      writing_score,
      overall_score,
      summary_feedback,
      raw_payload
    )
    values (
      v_uid,
      'internal_placement',
      p_target_level,
      v_reading,
      v_listening,
      v_speaking,
      v_writing,
      v_ef_equiv,
      format(
        'Passed Official 4-Skill Non-Compensatory Promotion Exam (%s -> %s, Overall %s/100, EF SET est. %s/100).',
        v_profile.cefr_level,
        p_target_level,
        v_overall,
        v_ef_equiv
      ),
      jsonb_build_object(
        'examAttemptId', v_attempt_id,
        'fromLevel', v_profile.cefr_level,
        'targetLevel', p_target_level,
        'speakingModality', v_modality
      )
    );
  end if;

  return query select
    v_attempt_id,
    v_profile.cefr_level,
    p_target_level,
    v_overall,
    v_passed,
    v_blocking,
    v_cooldown;
end;
$$;

revoke execute on function public.record_cefr_exam_attempt(
  public.cefr_level, integer, integer, integer, integer, integer, text, jsonb
) from public, anon;

grant execute on function public.record_cefr_exam_attempt(
  public.cefr_level, integer, integer, integer, integer, integer, text, jsonb
) to authenticated;
