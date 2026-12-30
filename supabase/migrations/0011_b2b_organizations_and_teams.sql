-- ============================================================================
-- DevSpeak v12 — 0011_b2b_organizations_and_teams.sql
-- Multi-Tenant B2B "DevSpeak for Teams" (Software Factories & Engineering Teams):
--   1. `public.organizations` & `public.organization_members` with
--      ENABLE + FORCE ROW LEVEL SECURITY, zero direct client write grants,
--      and recursion-free SELECT policies.
--   2. Atomic `SECURITY DEFINER` RPCs (`set search_path = public`):
--      - `create_organization(p_name, p_seat_limit)` (max 3 owned per user)
--      - `join_organization_by_code(p_invite_code)` (seat-limit enforced)
--      - `rotate_organization_invite_code(p_organization_id)` (owner/admin)
--      - `remove_organization_member(p_organization_id, p_target_user_id)`
--      - `get_organization_team_report(p_organization_id)` — Privacy-first
--        CTO/HR telemetry (CEFR delta, active days, 4-skill averages, exams;
--        NEVER exposes private transcripts, raw Vault errors, or user emails).
--
-- Does NOT modify 0001–0010. Idempotent: safe to run multiple times.
-- ============================================================================

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 80),
  slug text not null unique check (char_length(trim(slug)) between 2 and 90),
  invite_code text not null unique default upper(left(replace(gen_random_uuid()::text, '-', ''), 10)),
  seat_limit integer not null default 15 check (seat_limit between 1 and 500),
  plan_tier text not null default 'pilot' check (plan_tier in ('pilot', 'team', 'enterprise')),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index if not exists idx_org_members_user_id
  on public.organization_members (user_id);

create index if not exists idx_organizations_created_by
  on public.organizations (created_by);

drop trigger if exists trg_organizations_updated_at on public.organizations;
create trigger trg_organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

alter table public.organizations enable row level security;
alter table public.organizations force row level security;

alter table public.organization_members enable row level security;
alter table public.organization_members force row level security;

-- Zero-recursion SELECT policies
drop policy if exists "org_members_select_own" on public.organization_members;
create policy "org_members_select_own"
  on public.organization_members for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "organizations_select_member" on public.organizations;
create policy "organizations_select_member"
  on public.organizations for select
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members as m
      where m.organization_id = id
        and m.user_id = (select auth.uid())
    )
  );

-- Strictly read-only tables for clients; all mutations flow through SECURITY DEFINER RPCs
revoke all on table public.organizations from anon, public, authenticated;
grant select on table public.organizations to authenticated;

revoke all on table public.organization_members from anon, public, authenticated;
grant select on table public.organization_members to authenticated;

-- 1. Create Organization (Pilot Workspace) -----------------------------------
create or replace function public.create_organization(
  p_name text,
  p_seat_limit integer default 15
)
returns table (
  out_id uuid,
  out_name text,
  out_slug text,
  out_invite_code text,
  out_seat_limit integer,
  out_plan_tier text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_clean_name text := trim(coalesce(p_name, ''));
  v_safe_seats integer := least(greatest(coalesce(p_seat_limit, 15), 2), 50);
  v_owned_count integer;
  v_slug text;
  v_code text;
  v_org public.organizations%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if char_length(v_clean_name) < 2 or char_length(v_clean_name) > 80 then
    raise exception 'Organization name must be between 2 and 80 characters';
  end if;

  select count(*)
  into v_owned_count
  from public.organization_members as m
  where m.user_id = v_uid
    and m.role = 'owner';

  if v_owned_count >= 3 then
    raise exception 'Maximum of 3 team workspaces per owner reached';
  end if;

  v_slug := regexp_replace(lower(v_clean_name), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from left(v_slug, 48));
  if v_slug = '' then
    v_slug := 'team';
  end if;
  v_slug := v_slug || '-' || lower(left(replace(gen_random_uuid()::text, '-', ''), 6));
  v_code := upper(left(replace(gen_random_uuid()::text, '-', ''), 10));

  insert into public.organizations (
    name,
    slug,
    invite_code,
    seat_limit,
    plan_tier,
    created_by
  )
  values (
    v_clean_name,
    v_slug,
    v_code,
    v_safe_seats,
    'pilot',
    v_uid
  )
  returning * into v_org;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org.id, v_uid, 'owner');

  return query select
    v_org.id,
    v_org.name,
    v_org.slug,
    v_org.invite_code,
    v_org.seat_limit,
    v_org.plan_tier;
end;
$$;

revoke execute on function public.create_organization(text, integer)
  from public, anon;
grant execute on function public.create_organization(text, integer)
  to authenticated;

-- 2. Join Organization by Invite Code ----------------------------------------
create or replace function public.join_organization_by_code(
  p_invite_code text
)
returns table (
  out_organization_id uuid,
  out_organization_name text,
  out_role text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text := upper(trim(coalesce(p_invite_code, '')));
  v_org public.organizations%rowtype;
  v_existing_role text;
  v_member_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if char_length(v_code) < 6 or char_length(v_code) > 32 then
    raise exception 'Invalid team invite code';
  end if;

  select *
  into v_org
  from public.organizations as o
  where o.invite_code = v_code
  for update;

  if v_org.id is null then
    raise exception 'Team invite code not found or expired';
  end if;

  select m.role
  into v_existing_role
  from public.organization_members as m
  where m.organization_id = v_org.id
    and m.user_id = v_uid;

  if v_existing_role is not null then
    return query select v_org.id, v_org.name, v_existing_role;
    return;
  end if;

  select count(*)
  into v_member_count
  from public.organization_members as m
  where m.organization_id = v_org.id;

  if v_member_count >= v_org.seat_limit then
    raise exception 'Team seat limit reached (%/% seats)', v_member_count, v_org.seat_limit;
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org.id, v_uid, 'member');

  return query select v_org.id, v_org.name, 'member'::text;
end;
$$;

revoke execute on function public.join_organization_by_code(text)
  from public, anon;
grant execute on function public.join_organization_by_code(text)
  to authenticated;

-- 3. Rotate Invite Code (Owner/Admin Only) -----------------------------------
create or replace function public.rotate_organization_invite_code(
  p_organization_id uuid
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_next_code text := upper(left(replace(gen_random_uuid()::text, '-', ''), 10));
begin
  if v_uid is null or not exists (
    select 1
    from public.organization_members as m
    where m.organization_id = p_organization_id
      and m.user_id = v_uid
      and m.role in ('owner', 'admin')
  ) then
    raise exception 'Forbidden: team admin privileges required';
  end if;

  update public.organizations as o
  set invite_code = v_next_code
  where o.id = p_organization_id;

  return v_next_code;
end;
$$;

revoke execute on function public.rotate_organization_invite_code(uuid)
  from public, anon;
grant execute on function public.rotate_organization_invite_code(uuid)
  to authenticated;

-- 4. Remove Member or Leave Team ---------------------------------------------
create or replace function public.remove_organization_member(
  p_organization_id uuid,
  p_target_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_actor_role text;
  v_target_role text;
  v_owner_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select m.role into v_actor_role
  from public.organization_members as m
  where m.organization_id = p_organization_id and m.user_id = v_uid;

  select m.role into v_target_role
  from public.organization_members as m
  where m.organization_id = p_organization_id and m.user_id = p_target_user_id;

  if v_actor_role is null or v_target_role is null then
    raise exception 'Membership not found';
  end if;

  if p_target_user_id <> v_uid then
    if v_actor_role not in ('owner', 'admin') or v_target_role = 'owner' then
      raise exception 'Forbidden: insufficient permissions to remove this member';
    end if;
  else
    if v_target_role = 'owner' then
      select count(*) into v_owner_count
      from public.organization_members as m
      where m.organization_id = p_organization_id and m.role = 'owner';
      if v_owner_count <= 1 then
        raise exception 'The sole workspace owner cannot leave without transferring ownership';
      end if;
    end if;
  end if;

  delete from public.organization_members as m
  where m.organization_id = p_organization_id
    and m.user_id = p_target_user_id;

  return true;
end;
$$;

revoke execute on function public.remove_organization_member(uuid, uuid)
  from public, anon;
grant execute on function public.remove_organization_member(uuid, uuid)
  to authenticated;

-- 5. Privacy-First CTO / HR Executive Team Report RPC ------------------------
-- NEVER returns private chat turns, raw Error Vault phrases, or emails.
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

  -- Regular members only see org info + their own membership role (zero spying on peers)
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

  -- Owner / Admin CTO & HR Executive Report (aggregated, privacy-preserving)
  with roster as (
    select
      m.user_id,
      m.role as org_role,
      m.joined_at,
      coalesce(nullif(trim(p.display_name), ''), 'Team Engineer') as display_name,
      p.dev_role,
      p.cefr_level as current_cefr,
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
          'initialCefr', coalesce(r.initial_cefr, r.current_cefr),
          'currentCefr', r.current_cefr,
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
        order by r.weekly_xp desc, r.display_name asc
      ),
      '[]'::jsonb
    )
  into v_active_7d, v_total_sessions, v_total_exam_passes, v_avg_team_score, v_members
  from roster as r;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('level', coalesce(b.cefr_level::text, 'unassigned'), 'count', b.cnt)
      order by b.cefr_level nulls last
    ),
    '[]'::jsonb
  )
  into v_cefr_dist
  from (
    select p.cefr_level, count(*)::integer as cnt
    from public.organization_members as m
    join public.profiles as p on p.id = m.user_id
    where m.organization_id = p_organization_id
    group by p.cefr_level
  ) as b;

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
        case when v_member_count > 0 then round((v_active_7d::numeric / v_member_count) * 100)::integer else 0 end,
      'totalCompletedSessions', v_total_sessions,
      'totalExamPasses', v_total_exam_passes,
      'avgCommunicationScore', v_avg_team_score
    ),
    'cefrDistribution', v_cefr_dist,
    'members', v_members
  );
end;
$$;

revoke execute on function public.get_organization_team_report(uuid)
  from public, anon;
grant execute on function public.get_organization_team_report(uuid)
  to authenticated;
