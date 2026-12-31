-- ============================================================================
-- DevSpeak Migration 0018: Voice badge requires a microphone turn
-- Speaking scores already stored on a 0-10 scale are NOT rewritten here.
-- A saved 8 can mean either 8/10 or a genuinely weak 8/100, and the stored
-- feedback text is not a reliable discriminator. Profile reads rescale a
-- session only when all four scores are <= 10.
-- ============================================================================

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

  -- Voice Unlocked requires a real microphone turn. A typed speaking drill
  -- or a typed shadowing attempt does not qualify.
  if (
    (coalesce(p_used_voice, false) and v_xp > 0)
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
