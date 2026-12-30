-- ============================================================================
-- DevSpeak Migration 0013: Legal acceptances (append-only)
-- Records terms, privacy, age, US-transfer consent, and org-admin pilot
-- declarations. Clients may SELECT their own rows. Inserts happen only via
-- service_role after the Next.js server authenticates the user. Version and
-- accepted_at are server-controlled. UPDATE/DELETE are revoked from clients.
-- Account deletion still cascades through auth.users -> profiles.
-- ============================================================================

create table if not exists public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  consent_type text not null
    check (consent_type in ('terms', 'privacy', 'age_18', 'us_transfer', 'org_admin')),
  document_version text not null
    check (char_length(trim(document_version)) between 8 and 32),
  org_id uuid references public.organizations(id) on delete cascade,
  accepted_at timestamptz not null default now(),
  constraint legal_acceptances_org_scope check (
    (consent_type = 'org_admin' and org_id is not null)
    or (consent_type <> 'org_admin' and org_id is null)
  )
);

create unique index if not exists legal_acceptances_account_uidx
  on public.legal_acceptances (user_id, consent_type, document_version)
  where org_id is null;

create unique index if not exists legal_acceptances_org_uidx
  on public.legal_acceptances (user_id, consent_type, document_version, org_id)
  where org_id is not null;

create index if not exists idx_legal_acceptances_user_id
  on public.legal_acceptances (user_id);

alter table public.legal_acceptances enable row level security;
alter table public.legal_acceptances force row level security;

drop policy if exists "legal_acceptances_select_own" on public.legal_acceptances;
create policy "legal_acceptances_select_own"
  on public.legal_acceptances for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.legal_acceptances from anon, public, authenticated;
grant select on table public.legal_acceptances to authenticated;

revoke truncate, references, trigger on table public.legal_acceptances
  from anon, public, authenticated;

create or replace function public.legal_acceptances_force_server_stamp()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.accepted_at := now();
  if new.document_version is null or char_length(trim(new.document_version)) < 8 then
    raise exception 'document_version is required';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_legal_acceptances_force_server_stamp
  on public.legal_acceptances;
create trigger trg_legal_acceptances_force_server_stamp
  before insert on public.legal_acceptances
  for each row execute function public.legal_acceptances_force_server_stamp();

create or replace function public.legal_acceptances_block_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'legal_acceptances is append-only';
end;
$$;

drop trigger if exists trg_legal_acceptances_block_update
  on public.legal_acceptances;
create trigger trg_legal_acceptances_block_update
  before update on public.legal_acceptances
  for each row execute function public.legal_acceptances_block_mutation();
