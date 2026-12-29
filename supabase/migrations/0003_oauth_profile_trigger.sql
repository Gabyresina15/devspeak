-- ============================================================================
-- DevSpeak — 0003_oauth_profile_trigger.sql
-- Incremental migration for Google & GitHub OAuth profile display_name resolution.
-- Ensures raw_user_meta_data resolves in strict priority order:
--   display_name -> full_name -> name -> user_name -> email prefix
-- Does NOT modify or overwrite 0001_initial_schema.sql or 0002_fix_grants_and_rls.sql.
-- Idempotent: safe to run multiple times.
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_display_name text;
begin
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(trim(new.raw_user_meta_data->>'user_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Developer'
  );

  insert into public.profiles (id, display_name, dev_role)
  values (new.id, left(v_display_name, 60), 'full_stack')
  on conflict (id) do update
  set display_name = coalesce(
    nullif(trim(public.profiles.display_name), ''),
    excluded.display_name
  );

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Backfill any existing OAuth users whose profile row was missing or had blank display_name
insert into public.profiles (id, display_name, dev_role)
select
  u.id,
  left(
    coalesce(
      nullif(trim(u.raw_user_meta_data->>'display_name'), ''),
      nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(u.raw_user_meta_data->>'name'), ''),
      nullif(trim(u.raw_user_meta_data->>'user_name'), ''),
      nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
      'Developer'
    ),
    60
  ),
  'full_stack'
from auth.users u
on conflict (id) do update
set display_name = coalesce(
  nullif(trim(public.profiles.display_name), ''),
  excluded.display_name
);
