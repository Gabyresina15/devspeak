-- ============================================================================
-- DevSpeak v6 — 0007_revoke_excess_table_privileges.sql
-- Supabase default privileges leave TRUNCATE / REFERENCES / TRIGGER on new
-- tables for `authenticated`. TRUNCATE bypasses RLS, so strip them everywhere.
-- Idempotent.
-- ============================================================================
revoke truncate, references, trigger on table
  public.profiles,
  public.cefr_assessments,
  public.practice_sessions,
  public.session_turns,
  public.error_vault_items,
  public.srs_review_logs,
  public.daily_usage_quotas,
  public.saved_chunks,
  public.user_milestones,
  public.lesson_completions,
  public.product_feedback
from anon, public, authenticated;
