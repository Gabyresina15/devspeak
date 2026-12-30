-- ============================================================================
-- DevSpeak Migration 0017: Explicit least-privilege table grants for service_role
-- Hosted Supabase projects restrict default ACLs for postgres-created tables
-- to TRUNCATE/REFERENCES/TRIGGER/MAINTAIN for service_role, omitting
-- SELECT/INSERT/UPDATE/DELETE unless granted explicitly.
--
-- Grants only the minimum privileges required by createSupabaseAdminClient()
-- in Next.js server routes and read-only SELECT on internal 0015-0016 tables.
-- Does NOT modify anon or authenticated grants or RLS policies.
-- ============================================================================

grant usage on schema public to service_role;

-- 0013 legal_acceptances (append-only: SELECT + INSERT only; no UPDATE/DELETE)
grant select, insert on table public.legal_acceptances to service_role;

-- 0015-0016 internal server tables (read-only; writes run via SECURITY DEFINER RPCs)
grant select on table public.ai_quota_settings to service_role;
grant select on table public.organization_invitations to service_role;
grant select on table public.organization_join_attempts to service_role;

-- Server-authoritative onboarding, sessions, turns, and SRS routes
grant select, insert, update on table public.profiles to service_role;
grant select, insert on table public.cefr_assessments to service_role;
grant select, insert, update, delete on table public.practice_sessions to service_role;
grant select, insert on table public.session_turns to service_role;
grant select, insert, update on table public.error_vault_items to service_role;
grant select, insert on table public.srs_review_logs to service_role;
