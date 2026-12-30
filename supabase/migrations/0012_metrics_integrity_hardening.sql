-- ============================================================================
-- DevSpeak Migration 0012: Metrics Integrity Hardening (PR 1 — Ola 1)
-- Closes SEC-01, SEC-02, SEC-03, SEC-07, and BUG-07.
--
-- Security design:
--   1. `authenticated` can NEVER directly mutate CEFR levels, onboarding status,
--      assessments, practice sessions, session turns, lesson completions, or
--      official exam attempts via PostgREST + anon key.
--   2. Server-authoritative writes flow exclusively through `service_role`
--      inside verified Next.js Route Handlers after `supabase.auth.getUser()`.
--   3. All reads remain on the user JWT client protected by FORCE RLS.
--   4. CTO/HR team reports expose `cefrLevelSource` so self-reported EF SET
--      baselines are clearly distinguished from placement tests & verified exams.
-- ============================================================================

-- 1. Track CEFR level provenance (`SEC-07`)
--    Add nullable first so backfill ONLY touches rows where cefr_level_source is null.
alter table public.profiles
  add column if not exists cefr_level_source text;

update public.profiles as p
set cefr_level_source = case
  when p.cefr_level is not null and exists (
    select 1
    from public.cefr_exam_attempts as ea
    where ea.user_id = p.id
      and ea.passed = true
      and ea.target_level = p.cefr_level
  ) then 'verified_exam'
  when p.cefr_level is not null and (
    select a.source
    from public.cefr_assessments as a
    where a.user_id = p.id
    order by a.created_at desc
    limit 1
  ) = 'ef_set' then 'self_reported_ef_set'
  else 'placement_test'
end
where p.cefr_level_source is null;

alter table public.profiles
  alter column cefr_level_source set default 'placement_test',
  alter column cefr_level_source set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_cefr_level_source_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_cefr_level_source_check
      check (cefr_level_source in ('placement_test', 'verified_exam', 'self_reported_ef_set'));
  end if;
end;
$$;

-- 2. SEC-01: Revoke direct client writes to `profiles.cefr_level`,
--    `onboarding_completed`, and `cefr_level_source`.
--    `authenticated` may ONLY update safe personal preferences.
revoke insert, update, delete on table public.profiles from authenticated;

grant update (
  display_name,
  dev_role,
  spanish_support_enabled,
  tts_speed,
  weekly_xp_goal,
  study_trigger_if,
  study_trigger_then
) on table public.profiles to authenticated;

-- 3. SEC-02: Revoke direct client writes to auditable learning telemetry tables.
--    Keep SELECT (with FORCE RLS own-row policies) for authenticated reads.
revoke insert, update, delete on table public.practice_sessions from authenticated;
revoke insert, update, delete on table public.session_turns from authenticated;
revoke insert, update, delete on table public.lesson_completions from authenticated;
revoke insert, update, delete on table public.cefr_assessments from authenticated;
revoke insert, update, delete on table public.srs_review_logs from authenticated;
-- Also block direct client INSERT/UPDATE on error_vault_items so learners cannot
-- flip `is_mastered = true` via PostgREST to spoof CEFR exam mastery gates.
-- Keep SELECT and DELETE so users can inspect and remove their own vault rows.
revoke insert, update on table public.error_vault_items from authenticated;

-- Defense in depth: drop obsolete client write RLS policies on those tables
drop policy if exists "practice_sessions_insert_own" on public.practice_sessions;
drop policy if exists "practice_sessions_update_own" on public.practice_sessions;
drop policy if exists "practice_sessions_delete_own" on public.practice_sessions;
drop policy if exists "session_turns_insert_own" on public.session_turns;
drop policy if exists "lesson_completions_insert_own" on public.lesson_completions;
drop policy if exists "lesson_completions_update_own" on public.lesson_completions;
drop policy if exists "cefr_assessments_insert_own" on public.cefr_assessments;
drop policy if exists "srs_review_logs_insert_own" on public.srs_review_logs;
drop policy if exists "error_vault_items_insert_own" on public.error_vault_items;
drop policy if exists "error_vault_items_update_own" on public.error_vault_items;

-- Revoke legacy SECURITY INVOKER upsert_error_vault_item (would fail once
-- authenticated INSERT/UPDATE on error_vault_items is revoked) and replace with
-- a server-only SECURITY DEFINER RPC restricted exclusively to service_role.
revoke execute on function public.upsert_error_vault_item(
  text, text, public.error_category, text, text, text, text, uuid
) from public, anon, authenticated;

create or replace function public.upsert_error_vault_item_server(
  p_user_id uuid,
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
security definer
set search_path = public
as $$
declare
  v_row public.error_vault_items;
begin
  if p_user_id is null then
    raise exception 'User ID is required';
  end if;

  if p_source_session_id is not null and not exists (
    select 1
    from public.practice_sessions as s
    where s.id = p_source_session_id
      and s.user_id = p_user_id
  ) then
    raise exception 'Forbidden: source session does not belong to user';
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
    p_user_id,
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

revoke all on function public.upsert_error_vault_item_server(
  uuid, text, text, public.error_category, text, text, text, text, uuid
) from public, anon, authenticated;

grant execute on function public.upsert_error_vault_item_server(
  uuid, text, text, public.error_category, text, text, text, text, uuid
) to service_role;

-- 4. SEC-03: Revoke direct browser execution of `record_cefr_exam_attempt`
revoke execute on function public.record_cefr_exam_attempt(
  public.cefr_level, integer, integer, integer, integer, integer, text, jsonb
) from public, anon, authenticated;

-- Server-only replacement RPC executable strictly by `service_role`
create or replace function public.record_cefr_exam_attempt_server(
  p_user_id uuid,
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
  if p_user_id is null then
    raise exception 'User ID is required';
  end if;

  select *
  into v_profile
  from public.profiles as p
  where p.id = p_user_id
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

  select max(a.cooldown_until)
  into v_active_cooldown
  from public.cefr_exam_attempts as a
  where a.user_id = p_user_id
    and a.passed = false
    and a.cooldown_until is not null
    and a.cooldown_until > now();

  if v_active_cooldown is not null then
    raise exception 'Exam cooldown active until %', v_active_cooldown;
  end if;

  select count(*)
  into v_distinct_days
  from (
    select to_char(coalesce(ps.completed_at, ps.created_at) at time zone 'UTC', 'YYYY-MM-DD') as d
    from public.practice_sessions as ps
    where ps.user_id = p_user_id and ps.status = 'completed'
    union
    select to_char(lc.completed_at at time zone 'UTC', 'YYYY-MM-DD') as d
    from public.lesson_completions as lc
    where lc.user_id = p_user_id
    union
    select to_char(sr.reviewed_at at time zone 'UTC', 'YYYY-MM-DD') as d
    from public.srs_review_logs as sr
    where sr.user_id = p_user_id
    union
    select to_char(dq.usage_date, 'YYYY-MM-DD') as d
    from public.daily_usage_quotas as dq
    where dq.user_id = p_user_id
  ) as activity_dates;

  if v_distinct_days < 5 then
    raise exception 'Longitudinal Mastery Gate incomplete: % of 5 distinct practice days recorded', v_distinct_days;
  end if;

  select count(*)
  into v_completed_sessions
  from public.practice_sessions as ps
  where ps.user_id = p_user_id
    and ps.status = 'completed';

  if v_completed_sessions < 4 then
    raise exception 'Session Mastery Gate incomplete: % of 4 completed sessions recorded', v_completed_sessions;
  end if;

  select
    (select count(*) from public.srs_review_logs as sr where sr.user_id = p_user_id) +
    (select count(*) from public.error_vault_items as ev where ev.user_id = p_user_id and ev.is_mastered = true)
  into v_vault_activity;

  if v_vault_activity < 3 then
    raise exception 'Spaced Repetition Mastery Gate incomplete: % of 3 reviews/mastered items recorded', v_vault_activity;
  end if;

  v_overall := round((v_reading + v_listening + v_writing + v_speaking)::numeric / 4.0)::integer;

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
    p_user_id,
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
      cefr_level_source = 'verified_exam',
      spanish_support_enabled = v_new_spanish_default,
      tts_speed = v_new_tts_speed
    where p.id = p_user_id;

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
      p_user_id,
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

revoke all on function public.record_cefr_exam_attempt_server(
  uuid, public.cefr_level, integer, integer, integer, integer, integer, text, jsonb
) from public, anon, authenticated;

grant execute on function public.record_cefr_exam_attempt_server(
  uuid, public.cefr_level, integer, integer, integer, integer, integer, text, jsonb
) to service_role;

-- 5. SEC-02 + BUG-07: Atomic server-only lesson/listening completion upsert
--    (eliminates read-modify-write race on `attempts_count` and blocks client writes)
create or replace function public.record_lesson_completion_server(
  p_user_id uuid,
  p_unit_slug text,
  p_cefr_band public.cefr_level,
  p_drill_score integer
)
returns public.lesson_completions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_score integer := least(greatest(coalesce(p_drill_score, 0), 0), 100);
  v_row public.lesson_completions%rowtype;
begin
  if p_user_id is null then
    raise exception 'User ID is required';
  end if;

  insert into public.lesson_completions (
    user_id,
    unit_slug,
    cefr_band,
    drill_score,
    attempts_count,
    completed_at
  )
  values (
    p_user_id,
    trim(p_unit_slug),
    p_cefr_band,
    v_score,
    1,
    now()
  )
  on conflict (user_id, unit_slug)
  do update set
    drill_score = greatest(public.lesson_completions.drill_score, excluded.drill_score),
    attempts_count = public.lesson_completions.attempts_count + 1,
    completed_at = now(),
    updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.record_lesson_completion_server(
  uuid, text, public.cefr_level, integer
) from public, anon, authenticated;

grant execute on function public.record_lesson_completion_server(
  uuid, text, public.cefr_level, integer
) to service_role;

-- 6. SEC-07: Include `cefrLevelSource` in `get_organization_team_report` so
--    CTOs clearly distinguish self-reported EF SET levels from verified assessments.
create or replace function public.get_organization_team_report(
  p_organization_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_actor_role text;
  v_org public.organizations%rowtype;
  v_members jsonb := '[]'::jsonb;
  v_member_count integer := 0;
  v_active_7d integer := 0;
  v_total_sessions integer := 0;
  v_total_exam_passes integer := 0;
  v_avg_team_score integer := null;
  v_cefr_dist jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select m.role
  into v_actor_role
  from public.organization_members as m
  where m.organization_id = p_organization_id
    and m.user_id = v_uid;

  if v_actor_role is null then
    raise exception 'Forbidden: not a member of this organization';
  end if;

  select * into v_org
  from public.organizations as o
  where o.id = p_organization_id;

  select count(*) into v_member_count
  from public.organization_members as m
  where m.organization_id = p_organization_id;

  if v_actor_role not in ('owner', 'admin') then
    return jsonb_build_object(
      'organization', jsonb_build_object(
        'id', v_org.id,
        'name', v_org.name,
        'slug', v_org.slug,
        'planTier', v_org.plan_tier,
        'seatLimit', v_org.seat_limit,
        'memberCount', v_member_count,
        'inviteCode', null
      ),
      'viewerRole', v_actor_role,
      'summary', null,
      'cefrDistribution', '[]'::jsonb,
      'members', '[]'::jsonb
    );
  end if;

  with roster as (
    select
      m.user_id,
      m.role as org_role,
      m.joined_at,
      coalesce(nullif(trim(p.display_name), ''), 'Team Engineer') as display_name,
      p.dev_role,
      p.cefr_level as current_cefr,
      p.cefr_level_source,
      p.current_streak,
      p.longest_streak,
      p.weekly_xp,
      p.weekly_xp_goal,
      p.total_xp,
      p.last_practice_date,
      (
        select a.assigned_level
        from public.cefr_assessments as a
        where a.user_id = m.user_id
        order by a.created_at asc
        limit 1
      ) as initial_cefr,
      (
        select count(*)::integer
        from public.practice_sessions as ps
        where ps.user_id = m.user_id
          and ps.status = 'completed'
      ) as completed_sessions,
      (
        select round(avg((
          coalesce(ps.clarity_score, 0) +
          coalesce(ps.grammar_score, 0) +
          coalesce(ps.naturalness_score, 0) +
          coalesce(ps.vocabulary_score, 0)
        )::numeric / 4.0))::integer
        from public.practice_sessions as ps
        where ps.user_id = m.user_id
          and ps.status = 'completed'
          and ps.clarity_score is not null
      ) as avg_score,
      (
        select count(*)::integer
        from public.lesson_completions as lc
        where lc.user_id = m.user_id
          and lc.unit_slug not like 'listen:%'
      ) as learn_units_done,
      (
        select count(*)::integer
        from public.lesson_completions as lc
        where lc.user_id = m.user_id
          and lc.unit_slug like 'listen:%'
          and lc.drill_score >= 75
      ) as listening_calls_passed,
      (
        select count(*)::integer
        from public.cefr_exam_attempts as ea
        where ea.user_id = m.user_id
          and ea.passed = true
      ) as exams_passed,
      (
        select count(*)::integer
        from (
          select to_char(coalesce(ps.completed_at, ps.created_at) at time zone 'UTC', 'YYYY-MM-DD') as d
          from public.practice_sessions as ps
          where ps.user_id = m.user_id
            and ps.status = 'completed'
            and coalesce(ps.completed_at, ps.created_at) >= now() - interval '14 days'
          union
          select to_char(lc.completed_at at time zone 'UTC', 'YYYY-MM-DD') as d
          from public.lesson_completions as lc
          where lc.user_id = m.user_id
            and lc.completed_at >= now() - interval '14 days'
          union
          select to_char(sr.reviewed_at at time zone 'UTC', 'YYYY-MM-DD') as d
          from public.srs_review_logs as sr
          where sr.user_id = m.user_id
            and sr.reviewed_at >= now() - interval '14 days'
        ) as active_days
      ) as active_days_14d
    from public.organization_members as m
    join public.profiles as p on p.id = m.user_id
    where m.organization_id = p_organization_id
  )
  select
    count(*) filter (
      where r.last_practice_date is not null
        and r.last_practice_date >= current_date - 7
    )::integer,
    coalesce(sum(r.completed_sessions), 0)::integer,
    coalesce(sum(r.exams_passed), 0)::integer,
    round(avg(r.avg_score))::integer,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'userId', r.user_id,
          'orgRole', r.org_role,
          'displayName', r.display_name,
          'devRole', r.dev_role,
          'initialCefr', r.initial_cefr,
          'currentCefr', r.current_cefr,
          'cefrLevelSource', r.cefr_level_source,
          'currentStreak', r.current_streak,
          'longestStreak', r.longest_streak,
          'weeklyXp', r.weekly_xp,
          'weeklyXpGoal', r.weekly_xp_goal,
          'totalXp', r.total_xp,
          'activeDays14d', r.active_days_14d,
          'completedSessions', r.completed_sessions,
          'avgScore', r.avg_score,
          'learnUnitsDone', r.learn_units_done,
          'listeningCallsPassed', r.listening_calls_passed,
          'examsPassed', r.exams_passed,
          'lastPracticeDate', r.last_practice_date,
          'joinedAt', r.joined_at
        )
        order by r.weekly_xp desc, r.joined_at asc
      ),
      '[]'::jsonb
    )
  into v_active_7d, v_total_sessions, v_total_exam_passes, v_avg_team_score, v_members
  from roster as r;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('level', lvl, 'count', cnt)
      order by array_position(array['A1','A2','B1','B2','C1','C2','uncalibrated'], lvl)
    ),
    '[]'::jsonb
  )
  into v_cefr_dist
  from (
    select coalesce(p.cefr_level::text, 'uncalibrated') as lvl, count(*)::integer as cnt
    from public.organization_members as m
    join public.profiles as p on p.id = m.user_id
    where m.organization_id = p_organization_id
    group by 1
  ) as dist;

  return jsonb_build_object(
    'organization', jsonb_build_object(
      'id', v_org.id,
      'name', v_org.name,
      'slug', v_org.slug,
      'planTier', v_org.plan_tier,
      'seatLimit', v_org.seat_limit,
      'memberCount', v_member_count,
      'inviteCode', v_org.invite_code
    ),
    'viewerRole', v_actor_role,
    'summary', jsonb_build_object(
      'activeMembers7d', v_active_7d,
      'weeklyAdoptionPercent',
        case when v_member_count > 0
          then round((v_active_7d::numeric / v_member_count::numeric) * 100)::integer
          else 0
        end,
      'totalCompletedSessions', v_total_sessions,
      'totalExamPasses', v_total_exam_passes,
      'avgCommunicationScore', v_avg_team_score
    ),
    'cefrDistribution', v_cefr_dist,
    'members', v_members
  );
end;
$$;
