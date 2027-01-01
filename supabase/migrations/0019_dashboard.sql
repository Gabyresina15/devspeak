-- ============================================================================
-- DevSpeak Migration 0019: dashboard home reads
-- One security-invoker RPC replaces the dashboard's small independent reads.
-- RLS still applies because the function runs as the calling user.
-- Indexes match the dashboard filters: completed sessions by completed_at,
-- and vault rows ordered by recurrence for one user.
-- ============================================================================

create index if not exists idx_practice_sessions_user_status_completed
  on public.practice_sessions (user_id, status, completed_at desc);

create index if not exists idx_error_vault_items_user_recurrence
  on public.error_vault_items (user_id, recurrence_count desc);

create or replace function public.get_dashboard_home()
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today_start timestamptz :=
    ((timezone('utc', now()))::date)::timestamp at time zone 'utc';
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  return jsonb_build_object(
    'dueCount', (
      select count(*)::integer
      from public.error_vault_items as v
      where v.user_id = v_uid
        and v.is_mastered = false
        and v.next_review_at <= now()
    ),
    'isFounder', exists (
      select 1
      from public.app_founders as f
      where f.user_id = v_uid
    ),
    'vaultCount', (
      select count(*)::integer
      from public.error_vault_items as v
      where v.user_id = v_uid
    ),
    'masteredCount', (
      select count(*)::integer
      from public.error_vault_items as v
      where v.user_id = v_uid
        and v.is_mastered = true
    ),
    'dueSrsCount', (
      select count(*)::integer
      from public.error_vault_items as v
      where v.user_id = v_uid
        and v.is_mastered = false
        and v.next_review_at <= now()
    ),
    'reviewedSrsTodayCount', (
      select count(*)::integer
      from public.srs_review_logs as l
      where l.user_id = v_uid
        and l.reviewed_at >= v_today_start
    ),
    'completedUnitSlugs', coalesce((
      select jsonb_agg(lc.unit_slug)
      from public.lesson_completions as lc
      where lc.user_id = v_uid
        and lc.unit_slug not like 'listen:%'
    ), '[]'::jsonb),
    'recentSessions', coalesce((
      select jsonb_agg(session_row order by session_row.completed_at desc nulls last)
      from (
        select
          ps.id,
          ps.module,
          ps.cefr_level_at_session,
          ps.scenario_title,
          ps.clarity_score,
          ps.grammar_score,
          ps.naturalness_score,
          ps.vocabulary_score,
          ps.duration_seconds,
          ps.completed_at,
          ps.created_at
        from public.practice_sessions as ps
        where ps.user_id = v_uid
          and ps.status = 'completed'
        order by ps.completed_at desc nulls last
        limit 10
      ) as session_row
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.get_dashboard_home() from public, anon;
grant execute on function public.get_dashboard_home() to authenticated;
