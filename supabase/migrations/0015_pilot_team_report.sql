-- ============================================================================
-- DevSpeak Migration 0015: Pilot window, invite hygiene, executive report
-- SEC-05 / SEC-12 / MT-01 / MT-02
-- ============================================================================

alter table public.organizations
  add column if not exists pilot_starts_at timestamptz,
  add column if not exists pilot_ends_at timestamptz,
  add column if not exists invite_expires_at timestamptz;

update public.organizations
set
  pilot_starts_at = coalesce(pilot_starts_at, created_at),
  pilot_ends_at = coalesce(pilot_ends_at, created_at + interval '21 days'),
  invite_expires_at = coalesce(invite_expires_at, now() + interval '7 days'),
  seat_limit = case
    when plan_tier = 'pilot' then least(seat_limit, 5)
    else seat_limit
  end
where pilot_starts_at is null
   or pilot_ends_at is null
   or invite_expires_at is null
   or (plan_tier = 'pilot' and seat_limit > 5);

alter table public.organizations
  alter column pilot_starts_at set default now(),
  alter column pilot_starts_at set not null,
  alter column pilot_ends_at set default (now() + interval '21 days'),
  alter column pilot_ends_at set not null,
  alter column invite_expires_at set default (now() + interval '7 days'),
  alter column invite_expires_at set not null;

alter table public.organizations
  drop constraint if exists organizations_pilot_seat_limit;
alter table public.organizations
  add constraint organizations_pilot_seat_limit
  check (plan_tier <> 'pilot' or seat_limit between 1 and 5);

-- SEC-05: members can read org metadata but not invite_code.
revoke select on table public.organizations from authenticated;
grant select (
  id,
  name,
  slug,
  seat_limit,
  plan_tier,
  created_by,
  created_at,
  updated_at,
  pilot_starts_at,
  pilot_ends_at,
  invite_expires_at
) on table public.organizations to authenticated;

create table if not exists public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (char_length(trim(email)) between 3 and 320),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  invited_by uuid references public.profiles(id) on delete set null,
  accepted_user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create unique index if not exists organization_invitations_pending_email_uidx
  on public.organization_invitations (organization_id, lower(email))
  where status = 'pending';

alter table public.organization_invitations enable row level security;
alter table public.organization_invitations force row level security;
revoke all on table public.organization_invitations from anon, public, authenticated;

create table if not exists public.organization_join_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index if not exists idx_org_join_attempts_user_time
  on public.organization_join_attempts (user_id, attempted_at desc);

alter table public.organization_join_attempts enable row level security;
alter table public.organization_join_attempts force row level security;
revoke all on table public.organization_join_attempts from anon, public, authenticated;

create or replace function public.create_organization(
  p_name text,
  p_seat_limit integer default 5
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
  v_safe_seats integer := least(greatest(coalesce(p_seat_limit, 5), 2), 5);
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
    name, slug, invite_code, seat_limit, plan_tier, created_by,
    pilot_starts_at, pilot_ends_at, invite_expires_at
  )
  values (
    v_clean_name, v_slug, v_code, v_safe_seats, 'pilot', v_uid,
    now(), now() + interval '21 days', now() + interval '7 days'
  )
  returning * into v_org;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org.id, v_uid, 'owner');

  return query select
    v_org.id, v_org.name, v_org.slug, v_org.invite_code, v_org.seat_limit, v_org.plan_tier;
end;
$$;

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
set search_path = public, auth
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text := upper(trim(coalesce(p_invite_code, '')));
  v_org public.organizations%rowtype;
  v_existing_role text;
  v_member_count integer;
  v_attempt_count integer;
  v_email text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.organization_join_attempts (user_id) values (v_uid);

  select count(*)
  into v_attempt_count
  from public.organization_join_attempts as a
  where a.user_id = v_uid
    and a.attempted_at > now() - interval '15 minutes';

  if v_attempt_count > 10 then
    raise exception 'Too many invite attempts. Try again later.';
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

  if v_org.invite_expires_at <= now() then
    raise exception 'Team invite code not found or expired';
  end if;

  if v_org.pilot_ends_at <= now() then
    raise exception 'This pilot has ended';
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

  select u.email into v_email
  from auth.users as u
  where u.id = v_uid;

  if v_email is not null then
    update public.organization_invitations as i
    set status = 'accepted',
        accepted_user_id = v_uid,
        accepted_at = now()
    where i.organization_id = v_org.id
      and i.status = 'pending'
      and lower(i.email) = lower(v_email);
  end if;

  return query select v_org.id, v_org.name, 'member'::text;
end;
$$;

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
  set invite_code = v_next_code,
      invite_expires_at = now() + interval '7 days'
  where o.id = p_organization_id;

  return v_next_code;
end;
$$;

create or replace function public.create_organization_invitation(
  p_organization_id uuid,
  p_email text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(trim(coalesce(p_email, '')));
  v_id uuid;
  v_ends timestamptz;
begin
  if v_uid is null or not exists (
    select 1 from public.organization_members as m
    where m.organization_id = p_organization_id
      and m.user_id = v_uid
      and m.role in ('owner', 'admin')
  ) then
    raise exception 'Forbidden: team admin privileges required';
  end if;

  select o.pilot_ends_at into v_ends
  from public.organizations as o
  where o.id = p_organization_id;

  if v_ends is null or v_ends <= now() then
    raise exception 'This pilot has ended';
  end if;

  if v_email !~ '^[^@]+@[^@]+\.[^@]+$' then
    raise exception 'Enter a valid invitation email';
  end if;

  insert into public.organization_invitations (
    organization_id, email, invited_by
  )
  values (p_organization_id, v_email, v_uid)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.create_organization_invitation(uuid, text)
  from public, anon;
grant execute on function public.create_organization_invitation(uuid, text)
  to authenticated;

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
  v_total_sessions integer := 0;
  v_scored_sessions integer := 0;
  v_avg_team_score integer := null;
  v_cefr_dist jsonb := '[]'::jsonb;
  v_weak jsonb := '[]'::jsonb;
  v_weak_participants integer := 0;
  v_invites jsonb := '[]'::jsonb;
  v_pilot_active boolean;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select m.role into v_actor_role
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

  v_pilot_active := v_org.pilot_ends_at > now();

  if v_actor_role not in ('owner', 'admin') then
    return jsonb_build_object(
      'organization', jsonb_build_object(
        'id', v_org.id,
        'name', v_org.name,
        'slug', v_org.slug,
        'planTier', v_org.plan_tier,
        'seatLimit', v_org.seat_limit,
        'memberCount', v_member_count,
        'inviteCode', null,
        'inviteExpiresAt', null,
        'pilotStartsAt', v_org.pilot_starts_at,
        'pilotEndsAt', v_org.pilot_ends_at,
        'pilotActive', v_pilot_active
      ),
      'viewerRole', v_actor_role,
      'summary', null,
      'cefrDistribution', '[]'::jsonb,
      'members', '[]'::jsonb,
      'teamWeakAreas', '[]'::jsonb,
      'teamWeakAreasHidden', true,
      'invitations', '[]'::jsonb,
      'headline', null
    );
  end if;

  with roster as (
    select
      m.user_id,
      m.role as org_role,
      coalesce(nullif(trim(p.display_name), ''), 'Team Engineer') as display_name,
      p.dev_role,
      p.cefr_level as current_cefr,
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
          and coalesce(ps.completed_at, ps.created_at) >= v_org.pilot_starts_at
          and coalesce(ps.completed_at, ps.created_at) <= v_org.pilot_ends_at
      ) as completed_sessions,
      (
        select count(*)::integer
        from public.practice_sessions as ps
        where ps.user_id = m.user_id
          and ps.status = 'completed'
          and ps.clarity_score is not null
          and coalesce(ps.completed_at, ps.created_at) >= v_org.pilot_starts_at
          and coalesce(ps.completed_at, ps.created_at) <= v_org.pilot_ends_at
      ) as scored_sessions,
      (
        select round(avg((
          coalesce(ps.clarity_score, 0) + coalesce(ps.grammar_score, 0) +
          coalesce(ps.naturalness_score, 0) + coalesce(ps.vocabulary_score, 0)
        )::numeric / 4.0))::integer
        from public.practice_sessions as ps
        where ps.user_id = m.user_id
          and ps.status = 'completed'
          and ps.clarity_score is not null
          and coalesce(ps.completed_at, ps.created_at) >= v_org.pilot_starts_at
          and coalesce(ps.completed_at, ps.created_at) <= v_org.pilot_ends_at
      ) as avg_score,
      (
        select round(avg(ps.clarity_score))::integer
        from public.practice_sessions as ps
        where ps.user_id = m.user_id and ps.status = 'completed'
          and ps.clarity_score is not null
          and coalesce(ps.completed_at, ps.created_at) >= v_org.pilot_starts_at
          and coalesce(ps.completed_at, ps.created_at) <= v_org.pilot_ends_at
      ) as clarity_score,
      (
        select round(avg(ps.grammar_score))::integer
        from public.practice_sessions as ps
        where ps.user_id = m.user_id and ps.status = 'completed'
          and ps.grammar_score is not null
          and coalesce(ps.completed_at, ps.created_at) >= v_org.pilot_starts_at
          and coalesce(ps.completed_at, ps.created_at) <= v_org.pilot_ends_at
      ) as grammar_score,
      (
        select round(avg(ps.naturalness_score))::integer
        from public.practice_sessions as ps
        where ps.user_id = m.user_id and ps.status = 'completed'
          and ps.naturalness_score is not null
          and coalesce(ps.completed_at, ps.created_at) >= v_org.pilot_starts_at
          and coalesce(ps.completed_at, ps.created_at) <= v_org.pilot_ends_at
      ) as naturalness_score,
      (
        select round(avg(ps.vocabulary_score))::integer
        from public.practice_sessions as ps
        where ps.user_id = m.user_id and ps.status = 'completed'
          and ps.vocabulary_score is not null
          and coalesce(ps.completed_at, ps.created_at) >= v_org.pilot_starts_at
          and coalesce(ps.completed_at, ps.created_at) <= v_org.pilot_ends_at
      ) as vocabulary_score,
      (
        select round(avg((
          coalesce(ps.clarity_score, 0) + coalesce(ps.grammar_score, 0) +
          coalesce(ps.naturalness_score, 0) + coalesce(ps.vocabulary_score, 0)
        )::numeric / 4.0))::integer
        from public.practice_sessions as ps
        where ps.user_id = m.user_id
          and ps.status = 'completed'
          and ps.clarity_score is not null
          and coalesce(ps.completed_at, ps.created_at) >= v_org.pilot_starts_at
          and coalesce(ps.completed_at, ps.created_at) <= least(v_org.pilot_ends_at, v_org.pilot_starts_at + interval '7 days')
      ) as score_start,
      (
        select count(*)::integer
        from public.lesson_completions as lc
        where lc.user_id = m.user_id
          and lc.unit_slug not like 'listen:%'
          and lc.completed_at >= v_org.pilot_starts_at
          and lc.completed_at <= v_org.pilot_ends_at
      ) as units_completed,
      (
        select count(*)::integer
        from public.lesson_completions as lc
        where lc.user_id = m.user_id
          and lc.unit_slug like 'listen:%'
          and lc.completed_at >= v_org.pilot_starts_at
          and lc.completed_at <= v_org.pilot_ends_at
      ) as listening_completed,
      (
        select count(*)::integer
        from public.cefr_exam_attempts as ea
        where ea.user_id = m.user_id
          and ea.passed = true
          and ea.created_at >= v_org.pilot_starts_at
          and ea.created_at <= v_org.pilot_ends_at
      ) as exams_completed,
      (
        exists (
          select 1 from public.practice_sessions as ps
          where ps.user_id = m.user_id and ps.status = 'completed'
            and coalesce(ps.completed_at, ps.created_at) >= now() - interval '7 days'
        )
        or exists (
          select 1 from public.lesson_completions as lc
          where lc.user_id = m.user_id
            and lc.completed_at >= now() - interval '7 days'
        )
      ) as active_last_7_days
    from public.organization_members as m
    join public.profiles as p on p.id = m.user_id
    where m.organization_id = p_organization_id
  )
  select
    coalesce(sum(r.completed_sessions), 0)::integer,
    coalesce(sum(r.scored_sessions), 0)::integer,
    case when coalesce(sum(r.scored_sessions), 0) > 0
      then round(sum(r.avg_score * r.scored_sessions)::numeric / sum(r.scored_sessions))::integer
      else null
    end,
    coalesce(jsonb_agg(
      jsonb_build_object(
        'userId', r.user_id,
        'orgRole', r.org_role,
        'displayName', r.display_name,
        'devRole', r.dev_role,
        'track', r.dev_role,
        'initialCefr', r.initial_cefr,
        'currentCefr', r.current_cefr,
        'completedSessions', r.completed_sessions,
        'scoredSessions', r.scored_sessions,
        'avgScore', r.avg_score,
        'scoreStart', r.score_start,
        'clarityScore', r.clarity_score,
        'grammarScore', r.grammar_score,
        'naturalnessScore', r.naturalness_score,
        'vocabularyScore', r.vocabulary_score,
        'unitsCompleted', r.units_completed,
        'listeningCompleted', r.listening_completed,
        'examsCompleted', r.exams_completed,
        'activeLast7Days', r.active_last_7_days
      )
      order by r.display_name asc
    ), '[]'::jsonb)
  into v_total_sessions, v_scored_sessions, v_avg_team_score, v_members
  from roster as r;

  select coalesce(jsonb_agg(jsonb_build_object('level', lvl, 'count', cnt)
    order by array_position(array['A1','A2','B1','B2','C1','C2','uncalibrated'], lvl)), '[]'::jsonb)
  into v_cefr_dist
  from (
    select coalesce(p.cefr_level::text, 'uncalibrated') as lvl, count(*)::integer as cnt
    from public.organization_members as m
    join public.profiles as p on p.id = m.user_id
    where m.organization_id = p_organization_id
    group by 1
  ) as dist;

  select count(distinct e.user_id)
  into v_weak_participants
  from public.error_vault_items as e
  join public.organization_members as m on m.user_id = e.user_id
  where m.organization_id = p_organization_id;

  if v_weak_participants >= 3 then
    select coalesce(jsonb_agg(jsonb_build_object('category', category, 'count', cnt) order by cnt desc), '[]'::jsonb)
    into v_weak
    from (
      select e.category::text as category, count(*)::integer as cnt
      from public.error_vault_items as e
      join public.organization_members as m on m.user_id = e.user_id
      where m.organization_id = p_organization_id
      group by e.category
      order by cnt desc
      limit 5
    ) as weak;
  else
    v_weak := '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(
    case
      when i.status = 'pending' then jsonb_build_object(
        'id', i.id,
        'status', i.status,
        'email', i.email
      )
      else jsonb_build_object(
        'id', i.id,
        'status', i.status,
        'displayName', coalesce(nullif(trim(p.display_name), ''), 'Team Engineer')
      )
    end
    order by i.created_at asc
  ), '[]'::jsonb)
  into v_invites
  from public.organization_invitations as i
  left join public.profiles as p on p.id = i.accepted_user_id
  where i.organization_id = p_organization_id
    and i.status in ('pending', 'accepted');

  return jsonb_build_object(
    'organization', jsonb_build_object(
      'id', v_org.id,
      'name', v_org.name,
      'slug', v_org.slug,
      'planTier', v_org.plan_tier,
      'seatLimit', v_org.seat_limit,
      'memberCount', v_member_count,
      'inviteCode', case when v_pilot_active then v_org.invite_code else null end,
      'inviteExpiresAt', case when v_pilot_active then v_org.invite_expires_at else null end,
      'pilotStartsAt', v_org.pilot_starts_at,
      'pilotEndsAt', v_org.pilot_ends_at,
      'pilotActive', v_pilot_active
    ),
    'viewerRole', v_actor_role,
    'summary', jsonb_build_object(
      'totalCompletedSessions', v_total_sessions,
      'scoredSessionCount', v_scored_sessions,
      'avgCommunicationScore', v_avg_team_score
    ),
    'cefrDistribution', v_cefr_dist,
    'members', v_members,
    'teamWeakAreas', v_weak,
    'teamWeakAreasHidden', v_weak_participants < 3,
    'invitations', v_invites,
    'headline', format(
      '%s: %s members, %s scored sessions in the pilot window.',
      v_org.name,
      v_member_count,
      v_scored_sessions
    )
  );
end;
$$;
