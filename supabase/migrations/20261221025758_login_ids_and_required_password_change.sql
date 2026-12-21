alter table public.users
  add column login_id text unique,
  add column password_change_required_at timestamptz,
  add constraint users_login_id_format
    check (login_id is null or login_id ~ '^[a-z][a-z0-9._-]{1,31}$');

create schema private_auth;
revoke all on schema private_auth from public, anon, authenticated;
grant usage on schema private_auth to authenticated;

-- This check must be able to read users without invoking users' own policy.
-- The function only evaluates the caller and does not expose any profile fields.
create function private_auth.password_change_complete()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users u
    where u.id = auth.uid()
      and u.is_active
      and u.password_change_required_at is null
  );
$$;

revoke all on function private_auth.password_change_complete() from public, anon, authenticated;
grant execute on function private_auth.password_change_complete() to authenticated;

-- Require password setup in addition to the existing role policies.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'users', 'departments', 'members', 'newcomer_profiles',
    'meeting_types', 'meetings', 'attendance_records', 'member_department_history',
    'leadership_meetings', 'leadership_items', 'chairboard_notes', 'login_history',
    'campaigns', 'campaign_participants', 'campaign_counter_logs'
  ] loop
    execute format(
      'create policy require_completed_password_change on public.%I as restrictive for all to authenticated
       using ((select private_auth.password_change_complete()))
       with check ((select private_auth.password_change_complete()))',
      table_name
    );
  end loop;
end;
$$;
