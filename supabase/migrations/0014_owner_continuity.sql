-- ============================================================================
-- DevSpeak Migration 0014: Owner continuity (SEC-04)
-- Deleting the creator account must not cascade-delete the organization.
-- A sole owner/admin cannot delete their account while other members remain.
-- If the owner is the only member, the empty organization is removed.
-- Ownership can be transferred to another current member.
-- ============================================================================

alter table public.organizations
  alter column created_by drop not null;

alter table public.organizations
  drop constraint if exists organizations_created_by_fkey;

alter table public.organizations
  add constraint organizations_created_by_fkey
  foreign key (created_by)
  references public.profiles(id)
  on delete set null;

create or replace function public.transfer_organization_ownership(
  p_organization_id uuid,
  p_new_owner_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_actor_role text;
  v_target_role text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_new_owner_id = v_uid then
    raise exception 'Choose another member to receive ownership';
  end if;

  select m.role into v_actor_role
  from public.organization_members as m
  where m.organization_id = p_organization_id
    and m.user_id = v_uid;

  if v_actor_role is distinct from 'owner' then
    raise exception 'Only the current owner can transfer ownership';
  end if;

  select m.role into v_target_role
  from public.organization_members as m
  where m.organization_id = p_organization_id
    and m.user_id = p_new_owner_id;

  if v_target_role is null then
    raise exception 'The new owner must already be a member of this organization';
  end if;

  update public.organization_members as m
  set role = 'admin'
  where m.organization_id = p_organization_id
    and m.user_id = v_uid;

  update public.organization_members as m
  set role = 'owner'
  where m.organization_id = p_organization_id
    and m.user_id = p_new_owner_id;

  update public.organizations as o
  set created_by = p_new_owner_id
  where o.id = p_organization_id;

  return true;
end;
$$;

revoke execute on function public.transfer_organization_ownership(uuid, uuid)
  from public, anon;
grant execute on function public.transfer_organization_ownership(uuid, uuid)
  to authenticated;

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
  v_org record;
  v_member_count integer;
  v_other_admin_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if coalesce(trim(p_confirmation), '') <> 'DELETE MY ACCOUNT' then
    raise exception 'Type DELETE MY ACCOUNT exactly to confirm permanent deletion';
  end if;

  for v_org in
    select m.organization_id, m.role
    from public.organization_members as m
    where m.user_id = v_uid
      and m.role in ('owner', 'admin')
  loop
    select count(*)
    into v_member_count
    from public.organization_members as m
    where m.organization_id = v_org.organization_id;

    select count(*)
    into v_other_admin_count
    from public.organization_members as m
    where m.organization_id = v_org.organization_id
      and m.user_id <> v_uid
      and m.role in ('owner', 'admin');

    if v_member_count > 1 and v_other_admin_count = 0 then
      raise exception 'Transfer ownership before deleting the only owner or admin account';
    end if;

    if v_member_count = 1 then
      delete from public.organizations
      where id = v_org.organization_id;
    end if;
  end loop;

  delete from auth.users
  where id = v_uid;

  return true;
end;
$$;

revoke execute on function public.delete_own_account(text) from public, anon;
grant execute on function public.delete_own_account(text) to authenticated;
