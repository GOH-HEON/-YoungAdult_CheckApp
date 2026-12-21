alter table public.members
  add column archived_at timestamptz,
  add constraint archived_members_are_inactive check (archived_at is null or not is_active);

create or replace function public.delete_member_with_attendance(p_member_id uuid)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select public.is_admin_user()) then
    raise insufficient_privilege using message = 'Administrator access is required to delete members';
  end if;

  perform 1
  from public.members
  where id = p_member_id and archived_at is null
  for update;

  if not found then
    return 'not_found';
  end if;

  if exists (select 1 from public.campaign_participants where member_id = p_member_id) then
    return 'has_campaign_participation';
  end if;

  delete from public.attendance_records where member_id = p_member_id;
  delete from public.members where id = p_member_id;

  if not found then
    raise exception 'Member deletion did not complete';
  end if;

  return 'deleted';
end;
$$;
