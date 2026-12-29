-- ============================================================================
-- DevSpeak — 0002_fix_grants_and_rls.sql
-- Fixes "permission denied for table profiles" (SQLSTATE 42501).
-- Root cause: 0001 created tables + RLS policies but never GRANTed table/schema
-- privileges. RLS policies only filter rows; the role still needs table-level
-- privileges first. Newer Supabase projects no longer auto-grant on new tables.
-- Idempotent: safe to run more than once.
-- ============================================================================

-- 1. Schema usage ------------------------------------------------------------
grant usage on schema public to authenticated;

-- 2. Revoke everything from anon/public on user tables (no public page reads them)
revoke all on table
  public.profiles,
  public.cefr_assessments,
  public.practice_sessions,
  public.session_turns,
  public.error_vault_items,
  public.srs_review_logs,
  public.daily_usage_quotas
from anon, public;

-- 3. Least-privilege table grants matching the existing RLS policies ---------
grant select, insert, update         on table public.profiles           to authenticated;
grant select, insert                 on table public.cefr_assessments   to authenticated;
grant select, insert, update, delete on table public.practice_sessions  to authenticated;
grant select, insert                 on table public.session_turns      to authenticated;
grant select, insert, update, delete on table public.error_vault_items  to authenticated;
grant select, insert                 on table public.srs_review_logs    to authenticated;
grant select, insert, update         on table public.daily_usage_quotas to authenticated;

-- 4. RPC functions: only authenticated may execute (exact signatures) --------
revoke execute on function public.consume_daily_quota(integer, integer, boolean)
  from public, anon;
grant  execute on function public.consume_daily_quota(integer, integer, boolean)
  to authenticated;

revoke execute on function public.upsert_error_vault_item(
  text, text, public.error_category, text, text, text, text, uuid
) from public, anon;
grant  execute on function public.upsert_error_vault_item(
  text, text, public.error_category, text, text, text, text, uuid
) to authenticated;

-- Trigger-only function: never callable through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 5. Harden set_updated_at() with a fixed search_path ------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 6. handle_new_user(): SECURITY DEFINER owned by postgres (BYPASSRLS), so
--    FORCE RLS does not block it. Re-declared to keep search_path pinned.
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
    nullif(trim(new.raw_user_meta_data->>'user_name'), ''),
    split_part(coalesce(new.email, 'developer'), '@', 1)
  );

  insert into public.profiles (id, display_name, dev_role)
  values (new.id, v_display_name, 'full_stack')
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 7. Idempotent backfill: users created before the trigger/grants worked -----
insert into public.profiles (id, display_name, dev_role)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(u.raw_user_meta_data->>'user_name'), ''),
    split_part(coalesce(u.email, 'developer'), '@', 1)
  ),
  'full_stack'
from auth.users u
on conflict (id) do nothing;

-- ============================================================================
-- VERIFICATION QUERIES (run separately in the SQL Editor)
-- ============================================================================
-- a) Table grants (expect authenticated rows only, matching section 3):
-- select grantee, table_name, string_agg(privilege_type, ', ' order by privilege_type) as privileges
-- from information_schema.role_table_grants
-- where table_schema = 'public'
--   and table_name in ('profiles','cefr_assessments','practice_sessions','session_turns',
--                      'error_vault_items','srs_review_logs','daily_usage_quotas')
--   and grantee in ('anon','authenticated','public')
-- group by grantee, table_name order by table_name, grantee;
--
-- b) RLS enabled + forced:
-- select c.relname, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
-- from pg_class c join pg_namespace n on n.oid = c.relnamespace
-- where n.nspname = 'public' and c.relkind = 'r' order by c.relname;
--
-- c) Policies:
-- select tablename, policyname, cmd, roles, qual, with_check
-- from pg_policies where schemaname = 'public' order by tablename, policyname;
--
-- d) Function EXECUTE privileges (expect authenticated only):
-- select p.proname, pg_get_function_identity_arguments(p.oid) as args,
--        has_function_privilege('anon', p.oid, 'execute')          as anon_exec,
--        has_function_privilege('authenticated', p.oid, 'execute') as auth_exec
-- from pg_proc p join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and p.proname in ('consume_daily_quota','upsert_error_vault_item','handle_new_user');
--
-- e) Your profile row (replace the email):
-- select p.id, p.display_name, p.cefr_level, p.onboarding_completed
-- from public.profiles p join auth.users u on u.id = p.id
-- where u.email = 'tu-email@dominio.com';
--
-- f) Users without a profile (expect 0 rows):
-- select u.id, u.email from auth.users u left join public.profiles p on p.id = u.id where p.id is null;
