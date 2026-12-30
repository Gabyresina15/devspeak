-- ============================================================================
-- DevSpeak Migration 0016: Cost controls (COST-01..04, SEC-15)
-- consume_daily_quota is server-only. Limits are not taken from the caller.
-- Per-user and per-organization daily caps apply before model calls.
-- ============================================================================

create table if not exists public.ai_quota_settings (
  id boolean primary key default true check (id),
  per_user_daily_limit integer not null default 60 check (per_user_daily_limit between 5 and 1000),
  per_org_daily_limit integer not null default 300 check (per_org_daily_limit between 10 and 20000),
  global_daily_limit integer not null default 20000 check (global_daily_limit between 100 and 100000)
);

insert into public.ai_quota_settings (id)
values (true)
on conflict (id) do nothing;

alter table public.ai_quota_settings enable row level security;
alter table public.ai_quota_settings force row level security;
revoke all on table public.ai_quota_settings from anon, public, authenticated;

create or replace function public.consume_daily_quota_server(
  p_user_id uuid,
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
  v_limit integer;
  v_org_limit integer;
  v_global_cap integer;
  v_tokens integer := least(greatest(coalesce(p_tokens_delta, 0), 0), 50000);
  v_is_speech boolean := coalesce(p_is_speech, false);
  v_global_today bigint;
  v_org_today bigint;
  v_row public.daily_usage_quotas%rowtype;
  v_next_window_start timestamptz;
  v_next_window_count smallint;
  v_current_metric integer;
  v_burst_per_minute constant smallint := 8;
begin
  if p_user_id is null then
    raise exception 'Authentication required';
  end if;

  select per_user_daily_limit, per_org_daily_limit, global_daily_limit
  into v_limit, v_org_limit, v_global_cap
  from public.ai_quota_settings
  where id = true;

  insert into public.daily_usage_quotas (
    user_id, usage_date, ai_requests_count, speech_requests_count,
    tokens_estimated, window_started_at, window_requests_count
  )
  values (p_user_id, current_date, 0, 0, 0, now(), 0)
  on conflict (user_id, usage_date) do nothing;

  select * into v_row
  from public.daily_usage_quotas as q
  where q.user_id = p_user_id and q.usage_date = current_date
  for update;

  v_current_metric := case
    when v_is_speech then v_row.speech_requests_count
    else v_row.ai_requests_count
  end;

  select coalesce(sum(q.ai_requests_count + q.speech_requests_count), 0)
  into v_global_today
  from public.daily_usage_quotas as q
  where q.usage_date = current_date;

  if v_global_today >= v_global_cap then
    return query select false, v_current_metric, 0;
    return;
  end if;

  select coalesce(sum(q.ai_requests_count + q.speech_requests_count), 0)
  into v_org_today
  from public.daily_usage_quotas as q
  where q.usage_date = current_date
    and q.user_id in (
      select m.user_id
      from public.organization_members as m
      where m.organization_id in (
        select organization_id
        from public.organization_members
        where user_id = p_user_id
      )
    );

  if v_org_today >= v_org_limit then
    return query select false, v_current_metric, 0;
    return;
  end if;

  if v_current_metric >= v_limit then
    return query select false, v_current_metric, 0;
    return;
  end if;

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
  where q.user_id = p_user_id
    and q.usage_date = current_date
  returning
    case when v_is_speech then q.speech_requests_count else q.ai_requests_count end
  into v_current_metric;

  return query select true, v_current_metric, greatest(0, v_limit - v_current_metric);
end;
$$;

revoke all on function public.consume_daily_quota_server(uuid, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.consume_daily_quota_server(uuid, integer, boolean)
  to service_role;

revoke execute on function public.consume_daily_quota(integer, integer, boolean)
  from public, anon, authenticated;
