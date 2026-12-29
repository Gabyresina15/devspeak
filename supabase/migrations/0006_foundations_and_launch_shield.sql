-- ============================================================================
-- DevSpeak v6 — 0006_foundations_and_launch_shield.sql
-- 1. `lesson_completions`: Persists progress across the 4-stage Guided
--    Learning Path from Zero (A1 -> B2+) with ENABLE + FORCE RLS.
-- 2. `product_feedback` + `submit_product_feedback` RPC: Write-only feedback
--    channel for LinkedIn testers with per-user cooldown and daily anti-spam
--    cap (zero SELECT privileges for `authenticated` so feedback stays private).
-- 3. `consume_daily_quota` upgrade: Global daily AI circuit breaker (1,000
--    requests/day across all users) + per-user 60-second burst limiter (8/min)
--    to protect API credits during public social media traffic spikes.
-- 4. `apply_profile_engagement` upgrade: Anti-farming 4-second cooldown,
--    server-enforced action XP caps, recent-activity verification for high-XP
--    events, and `foundation_lesson` support.
-- 5. `delete_own_account` RPC: Self-service GDPR account & cascade data wipe
--    without exposing a service_role key in serverless environment variables.
--
-- Does NOT modify 0001–0005. Idempotent: safe to run multiple times.
-- ============================================================================

-- 1. Extend `profiles` & `daily_usage_quotas` for burst & anti-farming windows
alter table public.profiles
  add column if not exists last_engagement_at timestamptz;

alter table public.daily_usage_quotas
  add column if not exists window_started_at timestamptz not null default now(),
  add column if not exists window_requests_count smallint not null default 0
    check (window_requests_count >= 0);

-- 2. Guided Foundations Progress (`lesson_completions`) ----------------------
create table if not exists public.lesson_completions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  unit_slug text not null check (char_length(trim(unit_slug)) between 3 and 80),
  cefr_band public.cefr_level not null,
  drill_score smallint not null check (drill_score between 0 and 100),
  attempts_count integer not null default 1 check (attempts_count >= 1),
  completed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, unit_slug)
);

create index if not exists idx_lesson_completions_user_completed
  on public.lesson_completions (user_id, completed_at desc);

drop trigger if exists trg_lesson_completions_updated_at on public.lesson_completions;
create trigger trg_lesson_completions_updated_at
  before update on public.lesson_completions
  for each row execute function public.set_updated_at();

alter table public.lesson_completions enable row level security;
alter table public.lesson_completions force row level security;

drop policy if exists "lesson_completions_select_own" on public.lesson_completions;
create policy "lesson_completions_select_own"
  on public.lesson_completions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "lesson_completions_insert_own" on public.lesson_completions;
create policy "lesson_completions_insert_own"
  on public.lesson_completions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "lesson_completions_update_own" on public.lesson_completions;
create policy "lesson_completions_update_own"
  on public.lesson_completions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on table public.lesson_completions from anon, public, authenticated;
grant select, insert, update on table public.lesson_completions to authenticated;

-- 3. Private LinkedIn Launch Feedback (`product_feedback`) -------------------
create table if not exists public.product_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  category text not null
    check (category in ('pedagogy', 'ux_ui', 'bug', 'feature_idea', 'general')),
  route_path text not null default '/dashboard'
    check (char_length(route_path) <= 120),
  message text not null
    check (char_length(trim(message)) between 8 and 1500),
  cefr_level public.cefr_level,
  created_at timestamptz not null default now()
);

create index if not exists idx_product_feedback_user_created
  on public.product_feedback (user_id, created_at desc);

alter table public.product_feedback enable row level security;
alter table public.product_feedback force row level security;

-- Zero direct table access for anon/authenticated: write-only via rate-limited RPC
revoke all on table public.product_feedback from anon, public, authenticated;

create or replace function public.submit_product_feedback(
  p_rating smallint,
  p_category text,
  p_route_path text,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_clean_msg text := trim(coalesce(p_message, ''));
  v_clean_route text := left(coalesce(nullif(trim(p_route_path), ''), '/dashboard'), 120);
  v_recent_24h integer;
  v_last_created timestamptz;
  v_cefr public.cefr_level;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5';
  end if;

  if p_category not in ('pedagogy', 'ux_ui', 'bug', 'feature_idea', 'general') then
    raise exception 'Invalid feedback category';
  end if;

  if char_length(v_clean_msg) < 8 or char_length(v_clean_msg) > 1500 then
    raise exception 'Feedback message must be between 8 and 1500 characters';
  end if;

  select count(*), max(f.created_at)
  into v_recent_24h, v_last_created
  from public.product_feedback as f
  where f.user_id = v_uid
    and f.created_at > now() - interval '24 hours';

  if v_last_created is not null and (now() - v_last_created) < interval '20 seconds' then
    raise exception 'Please wait a few seconds before sending another feedback note';
  end if;

  if coalesce(v_recent_24h, 0) >= 5 then
    raise exception 'Daily feedback limit reached (5 submissions per 24h)';
  end if;

  select p.cefr_level into v_cefr
  from public.profiles as p
  where p.id = v_uid;

  insert into public.product_feedback (
    user_id,
    rating,
    category,
    route_path,
    message,
    cefr_level
  )
  values (
    v_uid,
    p_rating,
    p_category,
    v_clean_route,
    v_clean_msg,
    v_cefr
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.submit_product_feedback(smallint, text, text, text)
  from public, anon;
grant execute on function public.submit_product_feedback(smallint, text, text, text)
  to authenticated;

-- 4. Upgrade `consume_daily_quota` with Global Cap + 60s Burst Limiter -------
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
  v_limit integer := least(greatest(coalesce(p_daily_limit, 60), 1), 200);
  v_tokens integer := least(greatest(coalesce(p_tokens_delta, 0), 0), 50000);
  v_is_speech boolean := coalesce(p_is_speech, false);
  v_global_cap constant integer := 1000;
  v_burst_per_minute constant smallint := 8;
  v_global_today bigint;
  v_row public.daily_usage_quotas%rowtype;
  v_next_window_start timestamptz;
  v_next_window_count smallint;
  v_current_metric integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.daily_usage_quotas (
    user_id,
    usage_date,
    ai_requests_count,
    speech_requests_count,
    tokens_estimated,
    window_started_at,
    window_requests_count
  )
  values (
    v_uid,
    current_date,
    0,
    0,
    0,
    now(),
    0
  )
  on conflict (user_id, usage_date) do nothing;

  select *
  into v_row
  from public.daily_usage_quotas as q
  where q.user_id = v_uid
    and q.usage_date = current_date
  for update;

  v_current_metric := case
    when v_is_speech then v_row.speech_requests_count
    else v_row.ai_requests_count
  end;

  -- 4a. Global daily circuit breaker across all users (protects API wallet)
  select coalesce(sum(q.ai_requests_count + q.speech_requests_count), 0)
  into v_global_today
  from public.daily_usage_quotas as q
  where q.usage_date = current_date;

  if v_global_today >= v_global_cap then
    return query select false, v_current_metric, 0;
    return;
  end if;

  -- 4b. Per-user daily limit check
  if v_current_metric >= v_limit then
    return query select false, v_current_metric, 0;
    return;
  end if;

  -- 4c. Per-user 60-second burst limiter (blocks concurrent Promise.all abuse)
  if (now() - v_row.window_started_at) > interval '60 seconds' then
    v_next_window_start := now();
    v_next_window_count := 1;
  else
    if v_row.window_requests_count >= v_burst_per_minute then
      return query select false, v_current_metric, greatest(0, v_limit - v_current_metric);
      return;
    end if;
    v_next_window_start := v_row.window_started_at;
    v_next_window_count := v_row.window_requests_count + 1;
  end if;

  update public.daily_usage_quotas as q
  set
    ai_requests_count = q.ai_requests_count + case when v_is_speech then 0 else 1 end,
    speech_requests_count = q.speech_requests_count + case when v_is_speech then 1 else 0 end,
    tokens_estimated = q.tokens_estimated + v_tokens,
    window_started_at = v_next_window_start,
    window_requests_count = v_next_window_count
  where q.user_id = v_uid
    and q.usage_date = current_date
  returning
    case when v_is_speech then q.speech_requests_count else q.ai_requests_count end
  into v_current_metric;

  return query select true, v_current_metric, greatest(0, v_limit - v_current_metric);
end;
$$;

revoke execute on function public.consume_daily_quota(integer, integer, boolean)
  from public, anon;
grant execute on function public.consume_daily_quota(integer, integer, boolean)
  to authenticated;

-- 5. Anti-Farming `apply_profile_engagement` + `foundation_lesson` support ---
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
  v_action text := coalesce(nullif(trim(p_action), ''), 'practice_touch');
  v_action_cap integer;
  v_xp integer;
  v_has_recent_proof boolean := true;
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

  v_action_cap := case v_action
    when 'chunk_saved' then 5
    when 'speaking_shadowing' then 15
    when 'srs_review' then 20
    when 'simulator_turn' then 25
    when 'foundation_lesson' then 30
    when 'speaking_evaluate' then 30
    when 'async_evaluate' then 35
    when 'simulator_complete' then 35
    when 'practice_touch' then 0
    else -1
  end;

  if v_action_cap < 0 then
    raise exception 'Invalid engagement action: %', v_action;
  end if;

  insert into public.profiles (id, dev_role)
  values (v_uid, 'full_stack')
  on conflict (id) do nothing;

  select *
  into v_profile
  from public.profiles as p
  where p.id = v_uid
  for update;

  -- Verify database proof of recent activity for high-XP completions (blocks console spoofing)
  if v_action in ('simulator_complete', 'async_evaluate', 'speaking_evaluate') then
    select exists (
      select 1
      from public.practice_sessions as ps
      where ps.user_id = v_uid
        and ps.status = 'completed'
        and coalesce(ps.completed_at, ps.updated_at) > now() - interval '120 seconds'
    ) into v_has_recent_proof;
  elsif v_action = 'foundation_lesson' then
    select exists (
      select 1
      from public.lesson_completions as lc
      where lc.user_id = v_uid
        and lc.updated_at > now() - interval '120 seconds'
    ) into v_has_recent_proof;
  elsif v_action = 'srs_review' then
    select exists (
      select 1
      from public.srs_review_logs as rl
      where rl.user_id = v_uid
        and rl.reviewed_at > now() - interval '120 seconds'
    ) into v_has_recent_proof;
  end if;

  -- Enforce 4-second anti-farming cooldown and action-specific XP ceiling
  if not v_has_recent_proof then
    v_xp := 0;
  elsif v_profile.last_engagement_at is not null
    and (now() - v_profile.last_engagement_at) < interval '4 seconds' then
    v_xp := 0;
  else
    v_xp := least(greatest(coalesce(p_xp_delta, 0), 0), v_action_cap);
  end if;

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
    streak_freeze_week_start = v_curr_monday,
    last_engagement_at = case when v_xp > 0 then now() else p.last_engagement_at end
  where p.id = v_uid;

  -- Server-verified technical milestones
  if exists (
    select 1 from public.practice_sessions as ps
    where ps.user_id = v_uid
      and ps.status = 'completed'
      and ps.module in (
        'standup', 'pr_review', 'pair_bug_triage',
        'interview_hr', 'interview_star', 'interview_system_design'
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

  if exists (
    select 1 from public.srs_review_logs as rl
    join public.error_vault_items as evi on evi.id = rl.item_id
    where rl.user_id = v_uid and evi.category = 'false_friend' and rl.grade >= 4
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

  if (
    (coalesce(p_used_voice, false) and v_xp > 0)
    or (v_action in ('speaking_evaluate', 'speaking_shadowing') and v_xp > 0)
    or exists (
      select 1 from public.practice_sessions as ps
      where ps.user_id = v_uid and ps.module = 'speaking_drill' and ps.status = 'completed'
    )
    or exists (
      select 1 from public.session_turns as st
      where st.user_id = v_uid and st.input_modality = 'voice'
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

  if (
    (select count(*) from public.srs_review_logs as rl where rl.user_id = v_uid) >= 5
    or exists (
      select 1 from public.error_vault_items as evi
      where evi.user_id = v_uid and evi.is_mastered = true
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

-- 6. Self-Service GDPR Account & All-Data Cascade Wipe -----------------------
create or replace function public.delete_own_account(
  p_confirmation text
)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if coalesce(trim(p_confirmation), '') <> 'DELETE MY ACCOUNT' then
    raise exception 'Type DELETE MY ACCOUNT exactly to confirm permanent deletion';
  end if;

  delete from auth.users
  where id = v_uid;

  return true;
end;
$$;

revoke execute on function public.delete_own_account(text) from public, anon;
grant execute on function public.delete_own_account(text) to authenticated;
