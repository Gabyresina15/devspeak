-- ============================================================================
-- DevSpeak v3 — 0004_engagement_and_learning_science.sql
-- Incremental migration for SLA Lexical Chunking (saved_chunks) and Ethical
-- Behavioral Habit Loop (Streak Freeze, Weekly XP, Sober Technical Milestones).
-- Strict RLS (ENABLE + FORCE) and least-privilege GRANTs for `authenticated`.
-- Does NOT modify 0001, 0002, or 0003. Idempotent: safe to run multiple times.
-- ============================================================================

-- 1. Extend public.profiles with Streak Freeze & XP tracking -----------------
alter table public.profiles
  add column if not exists total_xp integer not null default 0
    check (total_xp >= 0),
  add column if not exists weekly_xp integer not null default 0
    check (weekly_xp >= 0),
  add column if not exists weekly_xp_reset_date date not null default current_date,
  add column if not exists weekly_xp_goal integer not null default 250
    check (weekly_xp_goal between 50 and 5000),
  add column if not exists streak_freeze_available boolean not null default true,
  add column if not exists streak_freeze_used_on date,
  add column if not exists streak_freeze_week_start date not null default current_date;

-- 2. Lexical Work Chunks Bank (Krashen i+1 + Michael Lewis Chunking) ---------
create table if not exists public.saved_chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  chunk_phrase text not null,
  normalized_key text not null,
  usage_context text not null,
  translation_or_note text,
  cefr_target public.cefr_level not null,
  source_module public.module_type,
  times_reviewed integer not null default 0 check (times_reviewed >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, normalized_key)
);

create index if not exists idx_saved_chunks_user_created
  on public.saved_chunks (user_id, created_at desc);

alter table public.saved_chunks enable row level security;
alter table public.saved_chunks force row level security;

drop policy if exists "saved_chunks_select_own" on public.saved_chunks;
create policy "saved_chunks_select_own"
  on public.saved_chunks for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "saved_chunks_insert_own" on public.saved_chunks;
create policy "saved_chunks_insert_own"
  on public.saved_chunks for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_chunks_update_own" on public.saved_chunks;
create policy "saved_chunks_update_own"
  on public.saved_chunks for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "saved_chunks_delete_own" on public.saved_chunks;
create policy "saved_chunks_delete_own"
  on public.saved_chunks for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.saved_chunks from anon, public;
grant select, insert, update, delete on table public.saved_chunks to authenticated;

-- 3. Sober Engineering Milestones (user_milestones) --------------------------
create table if not exists public.user_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_key text not null
    check (
      badge_key in (
        'first_standup_shipped',
        'false_friend_slayer',
        'voice_unlocked',
        'vault_maintainer',
        'streak_7_days',
        'chunk_collector'
      )
    ),
  unlocked_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  unique (user_id, badge_key)
);

create index if not exists idx_user_milestones_user_unlocked
  on public.user_milestones (user_id, unlocked_at desc);

alter table public.user_milestones enable row level security;
alter table public.user_milestones force row level security;

drop policy if exists "user_milestones_select_own" on public.user_milestones;
create policy "user_milestones_select_own"
  on public.user_milestones for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_milestones_insert_own" on public.user_milestones;
create policy "user_milestones_insert_own"
  on public.user_milestones for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

revoke all on table public.user_milestones from anon, public;
grant select, insert on table public.user_milestones to authenticated;
