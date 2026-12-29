-- ============================================================================
-- DevSpeak v5 — 0005_security_hardening.sql
-- Production security hardening for public multi-tenant deployments:
--   1. Covering FK indexes for ON DELETE CASCADE / SET NULL performance.
--   2. Read-only client privileges on `daily_usage_quotas` + hardened
--      SECURITY DEFINER `consume_daily_quota` with bounded inputs.
--   3. Column-level INSERT/UPDATE privileges on `profiles` so clients cannot
--      spoof streaks, XP, or Streak Freezes via PostgREST.
--   4. Read-only client privileges on `user_milestones` + atomic row-locked
--      SECURITY DEFINER `apply_profile_engagement` RPC verifying milestones
--      directly against database state.
--   5. Cross-entity parent-ownership checks on `session_turns`,
--      `srs_review_logs`, and `error_vault_items` RLS policies.
--
-- Does NOT modify 0001–0004. Idempotent: safe to run multiple times.
-- ============================================================================

-- 1. Missing Foreign-Key Indexes (prevents sequential scans on parent deletes)
create index if not exists idx_error_vault_items_source_session
  on public.error_vault_items (source_session_id)
  where source_session_id is not null;

create index if not exists idx_srs_review_logs_item_id
  on public.srs_review_logs (item_id);

-- 2. Lock down `daily_usage_quotas` (SELECT-only for `authenticated`) ---------
drop policy if exists "daily_usage_quotas_insert_own" on public.daily_usage_quotas;
drop policy if exists "daily_usage_quotas_update_own" on public.daily_usage_quotas;
drop policy if exists "daily_usage_quotas_delete_own" on public.daily_usage_quotas;

revoke all on table public.daily_usage_quotas from anon, public, authenticated;
grant select on table public.daily_usage_quotas to authenticated;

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
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_daily_limit, 60), 1), 1000);
  v_tokens integer := least(greatest(coalesce(p_tokens_delta, 0), 0), 50000);
  v_is_speech boolean := coalesce(p_is_speech, false);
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

  update public.daily_usage_quotas as q
  set
    ai_requests_count = q.ai_requests_count + case when v_is_speech then 0 else 1 end,
    speech_requests_count = q.speech_requests_count + case when v_is_speech then 1 else 0 end,
    tokens_estimated = q.tokens_estimated + v_tokens
  where q.user_id = v_uid
    and q.usage_date = current_date
    and (
      case
        when v_is_speech then q.speech_requests_count < v_limit
        else q.ai_requests_count < v_limit
      end
    )
  returning
    case when v_is_speech then q.speech_requests_count else q.ai_requests_count end
  into v_count;

  if v_count is null then
    select
      case when v_is_speech then q.speech_requests_count else q.ai_requests_count end
    into v_count
    from public.daily_usage_quotas as q
    where q.user_id = v_uid
      and q.usage_date = current_date;

    return query select false, coalesce(v_count, v_limit), 0;
  else
    return query select true, v_count, greatest(0, v_limit - v_count);
  end if;
end;
$$;

revoke execute on function public.consume_daily_quota(integer, integer, boolean)
  from public, anon;
grant execute on function public.consume_daily_quota(integer, integer, boolean)
  to authenticated;

-- 3. Column-level privileges on `public.profiles` & read-only `user_milestones`
--    (`id` is included in UPDATE column list so PostgREST ON CONFLICT DO UPDATE
--    upserts succeed while `profiles_update_own` WITH CHECK enforces id = auth.uid())
revoke all on table public.profiles from anon, public, authenticated;
grant select on table public.profiles to authenticated;

grant insert (
  id,
  display_name,
  dev_role,
  cefr_level,
  spanish_support_enabled,
  tts_speed,
  onboarding_completed,
  weekly_xp_goal
) on table public.profiles to authenticated;

grant update (
  id,
  display_name,
  dev_role,
  cefr_level,
  spanish_support_enabled,
  tts_speed,
  onboarding_completed,
  weekly_xp_goal
) on table public.profiles to authenticated;

drop policy if exists "user_milestones_insert_own" on public.user_milestones;
drop policy if exists "user_milestones_update_own" on public.user_milestones;
drop policy if exists "user_milestones_delete_own" on public.user_milestones;

revoke all on table public.user_milestones from anon, public, authenticated;
grant select on table public.user_milestones to authenticated;

-- 4. Atomic SECURITY DEFINER Engagement, Streak Freeze & Verified Milestones --
create or replace function public.apply_profile_engagement(
  p_xp_delta integer default 0,
  p_action text default 'practice_touch',
  p_used_voice boolean default false
)
returns table (
  out_total_xp integer,
  out_weekly_xp integer,
  out_weekly_xp_goal integer,
  out_current_streak integer,
  out_longest_streak integer,
  out_streak_freeze_available boolean,
  out_freeze_consumed_today boolean,
  out_newly_unlocked_badges text[]
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_xp integer := least(greatest(coalesce(p_xp_delta, 0), 0), 50);
  v_action text := coalesce(nullif(trim(p_action), ''), 'practice_touch');
  v_today date := current_date;
  v_curr_monday date := date_trunc('week', current_date::timestamp)::date;
  v_prev_freeze_monday date;
  v_prev_xp_monday date;
  v_profile public.profiles%rowtype;
  v_delta_days integer;
  v_freeze_avail boolean;
  v_freeze_used_on date;
  v_freeze_consumed boolean := false;
  v_next_streak integer;
  v_next_longest integer;
  v_next_total_xp integer;
  v_next_weekly_xp integer;
  v_unlocked text[] := '{}'::text[];
  v_inserted_key text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if v_action not in (
    'srs_review',
    'simulator_turn',
    'simulator_complete',
    'async_evaluate',
    'speaking_shadowing',
    'speaking_evaluate',
    'chunk_saved',
    'practice_touch'
  ) then
    raise exception 'Invalid engagement action: %', v_action;
  end if;

  -- Ensure profile row exists and acquire row-level lock against concurrent turns
  insert into public.profiles (id, dev_role)
  values (v_uid, 'full_stack')
  on conflict (id) do nothing;

  select *
  into v_profile
  from public.profiles as p
  where p.id = v_uid
  for update;

  -- Replenish 1 Streak Freeze automatically at the start of each ISO week (Monday)
  v_prev_freeze_monday := case
    when v_profile.streak_freeze_week_start is not null
      then date_trunc('week', v_profile.streak_freeze_week_start::timestamp)::date
    else null
  end;

  v_freeze_avail := case
    when v_prev_freeze_monday is not null and v_prev_freeze_monday < v_curr_monday
      then true
    else coalesce(v_profile.streak_freeze_available, true)
  end;
  v_freeze_used_on := v_profile.streak_freeze_used_on;

  -- Evaluate daily practice streak with 1-day Streak Freeze protection
  if v_profile.last_practice_date is null then
    v_next_streak := greatest(1, v_profile.current_streak);
  else
    v_delta_days := v_today - v_profile.last_practice_date;
    if v_delta_days <= 0 then
      v_next_streak := greatest(1, v_profile.current_streak);
    elsif v_delta_days = 1 then
      v_next_streak := greatest(1, v_profile.current_streak + 1);
    elsif v_delta_days = 2 and v_freeze_avail and v_profile.current_streak > 0 then
      v_freeze_avail := false;
      v_freeze_used_on := v_today - 1;
      v_freeze_consumed := true;
      v_next_streak := v_profile.current_streak;
    else
      v_next_streak := 1;
    end if;
  end if;

  v_next_longest := greatest(v_profile.longest_streak, v_next_streak);

  -- Compute total & ISO-week XP
  v_prev_xp_monday := case
    when v_profile.weekly_xp_reset_date is not null
      then date_trunc('week', v_profile.weekly_xp_reset_date::timestamp)::date
    else null
  end;

  v_next_total_xp := greatest(0, v_profile.total_xp) + v_xp;
  v_next_weekly_xp := (
    case
      when v_prev_xp_monday is null or v_prev_xp_monday < v_curr_monday then 0
      else greatest(0, v_profile.weekly_xp)
    end
  ) + v_xp;

  update public.profiles as p
  set
    current_streak = v_next_streak,
    longest_streak = v_next_longest,
    last_practice_date = v_today,
    total_xp = v_next_total_xp,
    weekly_xp = v_next_weekly_xp,
    weekly_xp_reset_date = v_curr_monday,
    streak_freeze_available = v_freeze_avail,
    streak_freeze_used_on = v_freeze_used_on,
    streak_freeze_week_start = v_curr_monday
  where p.id = v_uid;

  -- Server-verified technical milestones (cannot be forged without real DB records)
  -- 1) first_standup_shipped
  if exists (
    select 1
    from public.practice_sessions as ps
    where ps.user_id = v_uid
      and ps.status = 'completed'
      and ps.module in (
        'standup',
        'pr_review',
        'pair_bug_triage',
        'interview_hr',
        'interview_star',
        'interview_system_design'
      )
  ) then
    insert into public.user_milestones (user_id, badge_key, metadata)
    values (v_uid, 'first_standup_shipped', jsonb_build_object('triggerAction', v_action))
    on conflict (user_id, badge_key) do nothing
    returning badge_key into v_inserted_key;

    if v_inserted_key is not null then
      v_unlocked := array_append(v_unlocked, v_inserted_key);
      v_inserted_key := null;
    end if;
  end if;

  -- 2) false_friend_slayer
  if exists (
    select 1
    from public.srs_review_logs as rl
    join public.error_vault_items as evi on evi.id = rl.item_id
    where rl.user_id = v_uid
      and evi.category = 'false_friend'
      and rl.grade >= 4
  ) then
    insert into public.user_milestones (user_id, badge_key, metadata)
    values (v_uid, 'false_friend_slayer', jsonb_build_object('triggerAction', v_action))
    on conflict (user_id, badge_key) do nothing
    returning badge_key into v_inserted_key;

    if v_inserted_key is not null then
      v_unlocked := array_append(v_unlocked, v_inserted_key);
      v_inserted_key := null;
    end if;
  end if;

  -- 3) voice_unlocked
  if (
    coalesce(p_used_voice, false)
    or v_action in ('speaking_evaluate', 'speaking_shadowing')
    or exists (
      select 1
      from public.practice_sessions as ps
      where ps.user_id = v_uid
        and ps.module = 'speaking_drill'
        and ps.status = 'completed'
    )
    or exists (
      select 1
      from public.session_turns as st
      where st.user_id = v_uid
        and st.input_modality = 'voice'
    )
  ) then
    insert into public.user_milestones (user_id, badge_key, metadata)
    values (v_uid, 'voice_unlocked', jsonb_build_object('triggerAction', v_action))
    on conflict (user_id, badge_key) do nothing
    returning badge_key into v_inserted_key;

    if v_inserted_key is not null then
      v_unlocked := array_append(v_unlocked, v_inserted_key);
      v_inserted_key := null;
    end if;
  end if;

  -- 4) vault_maintainer
  if (
    (select count(*) from public.srs_review_logs as rl where rl.user_id = v_uid) >= 5
    or exists (
      select 1
      from public.error_vault_items as evi
      where evi.user_id = v_uid
        and evi.is_mastered = true
    )
  ) then
    insert into public.user_milestones (user_id, badge_key, metadata)
    values (v_uid, 'vault_maintainer', jsonb_build_object('triggerAction', v_action))
    on conflict (user_id, badge_key) do nothing
    returning badge_key into v_inserted_key;

    if v_inserted_key is not null then
      v_unlocked := array_append(v_unlocked, v_inserted_key);
      v_inserted_key := null;
    end if;
  end if;

  -- 5) streak_7_days
  if (v_next_streak >= 7 or v_next_longest >= 7) then
    insert into public.user_milestones (user_id, badge_key, metadata)
    values (v_uid, 'streak_7_days', jsonb_build_object('triggerAction', v_action))
    on conflict (user_id, badge_key) do nothing
    returning badge_key into v_inserted_key;

    if v_inserted_key is not null then
      v_unlocked := array_append(v_unlocked, v_inserted_key);
      v_inserted_key := null;
    end if;
  end if;

  -- 6) chunk_collector
  if (select count(*) from public.saved_chunks as sc where sc.user_id = v_uid) >= 3 then
    insert into public.user_milestones (user_id, badge_key, metadata)
    values (v_uid, 'chunk_collector', jsonb_build_object('triggerAction', v_action))
    on conflict (user_id, badge_key) do nothing
    returning badge_key into v_inserted_key;

    if v_inserted_key is not null then
      v_unlocked := array_append(v_unlocked, v_inserted_key);
      v_inserted_key := null;
    end if;
  end if;

  return query select
    v_next_total_xp,
    v_next_weekly_xp,
    coalesce(v_profile.weekly_xp_goal, 250),
    v_next_streak,
    v_next_longest,
    v_freeze_avail,
    v_freeze_consumed,
    v_unlocked;
end;
$$;

revoke execute on function public.apply_profile_engagement(integer, text, boolean)
  from public, anon;
grant execute on function public.apply_profile_engagement(integer, text, boolean)
  to authenticated;

-- 5. Cross-Entity Parent-Ownership RLS Policies -------------------------------
-- 5a. session_turns: referenced `session_id` MUST belong to auth.uid()
drop policy if exists "session_turns_insert_own" on public.session_turns;
create policy "session_turns_insert_own"
  on public.session_turns for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.practice_sessions as s
      where s.id = session_id
        and s.user_id = (select auth.uid())
    )
  );

-- 5b. srs_review_logs: referenced `item_id` MUST belong to auth.uid()
drop policy if exists "srs_review_logs_insert_own" on public.srs_review_logs;
create policy "srs_review_logs_insert_own"
  on public.srs_review_logs for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.error_vault_items as i
      where i.id = item_id
        and i.user_id = (select auth.uid())
    )
  );

-- 5c. error_vault_items: `source_session_id` (when set) MUST belong to auth.uid()
drop policy if exists "error_vault_items_insert_own" on public.error_vault_items;
create policy "error_vault_items_insert_own"
  on public.error_vault_items for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      source_session_id is null
      or exists (
        select 1
        from public.practice_sessions as s
        where s.id = source_session_id
          and s.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "error_vault_items_update_own" on public.error_vault_items;
create policy "error_vault_items_update_own"
  on public.error_vault_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      source_session_id is null
      or exists (
        select 1
        from public.practice_sessions as s
        where s.id = source_session_id
          and s.user_id = (select auth.uid())
      )
    )
  );

-- ============================================================================
-- VERIFICATION QUERIES (optional — run in Supabase SQL Editor after migration)
-- ============================================================================
-- 1) Verify `daily_usage_quotas` & `user_milestones` allow SELECT only:
-- select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
-- from information_schema.role_table_grants
-- where table_schema = 'public'
--   and table_name in ('daily_usage_quotas', 'user_milestones')
--   and grantee in ('anon', 'authenticated', 'public')
-- group by table_name, grantee;
--
-- 2) Verify column-level UPDATE privileges on `profiles` exclude XP/streak fields:
-- select column_name, privilege_type
-- from information_schema.column_privileges
-- where table_schema = 'public'
--   and table_name = 'profiles'
--   and grantee = 'authenticated'
-- order by privilege_type, column_name;
--
-- 3) Verify RLS enabled + forced on all 9 public tables:
-- select c.relname, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
-- from pg_class c
-- join pg_namespace n on n.oid = c.relnamespace
-- where n.nspname = 'public' and c.relkind = 'r'
-- order by c.relname;
