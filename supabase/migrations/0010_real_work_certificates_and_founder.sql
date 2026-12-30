-- ============================================================================
-- DevSpeak v10 — 0010_real_work_certificates_and_founder.sql
-- 1. Opt-in Public Verifiable CEFR Certificates (`cefr_exam_attempts` columns
--    + `toggle_exam_certificate_sharing` & `get_public_verified_certificate`
--    RPCs) for LinkedIn / CV credential verification without exposing private
--    table rows or emails.
-- 2. Locked `app_founders` table (`ENABLE + FORCE RLS`, SELECT-only own row)
--    + `get_founder_dashboard_pulse()` SECURITY DEFINER RPC providing private
--    product funnel & feedback observability exclusively to registered
--    founders without needing a `service_role` key in serverless env vars.
--
-- Does NOT modify 0001–0009. Idempotent: safe to run multiple times.
-- ============================================================================

-- 1. Opt-in Verifiable Certificate columns on `public.cefr_exam_attempts` ----
alter table public.cefr_exam_attempts
  add column if not exists public_share_token uuid not null default gen_random_uuid(),
  add column if not exists is_public_shared boolean not null default false;

create unique index if not exists idx_cefr_exam_attempts_share_token
  on public.cefr_exam_attempts (public_share_token);

create or replace function public.toggle_exam_certificate_sharing(
  p_attempt_id uuid,
  p_shared boolean
)
returns table (
  out_attempt_id uuid,
  out_is_public_shared boolean,
  out_public_share_token uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.cefr_exam_attempts%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_row
  from public.cefr_exam_attempts as a
  where a.id = p_attempt_id
    and a.user_id = v_uid
  for update;

  if v_row.id is null then
    raise exception 'Exam attempt not found';
  end if;

  if not v_row.passed then
    raise exception 'Only passed official CEFR promotion exams can be shared publicly';
  end if;

  update public.cefr_exam_attempts as a
  set is_public_shared = coalesce(p_shared, false)
  where a.id = v_row.id
  returning a.id, a.is_public_shared, a.public_share_token
  into v_row.id, v_row.is_public_shared, v_row.public_share_token;

  return query select
    v_row.id,
    v_row.is_public_shared,
    v_row.public_share_token;
end;
$$;

revoke execute on function public.toggle_exam_certificate_sharing(uuid, boolean)
  from public, anon;
grant execute on function public.toggle_exam_certificate_sharing(uuid, boolean)
  to authenticated;

create or replace function public.get_public_verified_certificate(
  p_share_token uuid
)
returns table (
  certificate_code text,
  holder_name text,
  dev_role public.dev_role,
  from_level public.cefr_level,
  certified_level public.cefr_level,
  reading_score smallint,
  listening_score smallint,
  writing_score smallint,
  speaking_score smallint,
  overall_score smallint,
  ef_set_equivalent smallint,
  issued_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_share_token is null then
    return;
  end if;

  return query
  select
    'DS-' || a.target_level::text || '-' ||
      upper(left(replace(a.public_share_token::text, '-', ''), 8)) as certificate_code,
    coalesce(nullif(trim(p.display_name), ''), 'Verified Software Engineer') as holder_name,
    p.dev_role,
    a.from_level,
    a.target_level as certified_level,
    a.reading_score,
    a.listening_score,
    a.writing_score,
    a.speaking_score,
    a.overall_score,
    a.ef_set_equivalent,
    a.created_at as issued_at
  from public.cefr_exam_attempts as a
  join public.profiles as p on p.id = a.user_id
  where a.public_share_token = p_share_token
    and a.passed = true
    and a.is_public_shared = true
  limit 1;
end;
$$;

revoke execute on function public.get_public_verified_certificate(uuid)
  from public;
grant execute on function public.get_public_verified_certificate(uuid)
  to anon, authenticated;

-- 2. Locked Founder Registry & Private Founder Pulse RPC ---------------------
create table if not exists public.app_founders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);

alter table public.app_founders enable row level security;
alter table public.app_founders force row level security;

drop policy if exists "app_founders_select_own" on public.app_founders;
create policy "app_founders_select_own"
  on public.app_founders for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.app_founders from anon, public, authenticated;
grant select on table public.app_founders to authenticated;

-- Seed project creator safely only if present in auth.users
insert into public.app_founders (user_id)
select u.id
from auth.users as u
where u.id = 'cbe1977b-640c-459e-98ae-f908b77568fc'::uuid
on conflict (user_id) do nothing;

create or replace function public.get_founder_dashboard_pulse()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_payload jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.app_founders as f where f.user_id = v_uid
  ) then
    raise exception 'Forbidden: founder privileges required';
  end if;

  select jsonb_build_object(
    'totalUsers', (select count(*) from public.profiles),
    'onboardedUsers', (select count(*) from public.profiles where onboarding_completed = true),
    'activeUsersLast7d', (
      select count(*)
      from public.profiles
      where last_practice_date is not null
        and last_practice_date >= current_date - 7
    ),
    'totalCompletedSessions', (
      select count(*) from public.practice_sessions where status = 'completed'
    ),
    'totalLearnCompletions', (
      select count(*) from public.lesson_completions where unit_slug not like 'listen:%'
    ),
    'totalListeningCompletions', (
      select count(*) from public.lesson_completions where unit_slug like 'listen:%'
    ),
    'totalSrsReviews', (select count(*) from public.srs_review_logs),
    'totalExamAttempts', (select count(*) from public.cefr_exam_attempts),
    'totalExamPasses', (
      select count(*) from public.cefr_exam_attempts where passed = true
    ),
    'globalAiRequestsToday', (
      select coalesce(sum(ai_requests_count + speech_requests_count), 0)
      from public.daily_usage_quotas
      where usage_date = current_date
    ),
    'globalAiDailyCap', 1000,
    'cefrBreakdown', coalesce((
      select jsonb_agg(
        jsonb_build_object('level', coalesce(cefr_level::text, 'unassigned'), 'count', cnt)
        order by cefr_level nulls last
      )
      from (
        select cefr_level, count(*) as cnt
        from public.profiles
        group by cefr_level
      ) as b
    ), '[]'::jsonb),
    'recentFeedback', coalesce((
      select jsonb_agg(row_to_json(fb))
      from (
        select
          id,
          rating,
          category,
          route_path,
          cefr_level,
          message,
          created_at
        from public.product_feedback
        order by created_at desc
        limit 25
      ) as fb
    ), '[]'::jsonb),
    'recentLearners', coalesce((
      select jsonb_agg(row_to_json(lr))
      from (
        select
          left(id::text, 8) as learner_ref,
          dev_role,
          cefr_level,
          onboarding_completed,
          current_streak,
          total_xp,
          last_practice_date,
          created_at
        from public.profiles
        order by created_at desc
        limit 15
      ) as lr
    ), '[]'::jsonb)
  )
  into v_payload;

  return v_payload;
end;
$$;

revoke execute on function public.get_founder_dashboard_pulse()
  from public, anon;
grant execute on function public.get_founder_dashboard_pulse()
  to authenticated;
