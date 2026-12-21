create table public.member_department_history (
  effective_until date not null,
  member_id uuid not null references public.members(id) on delete cascade,
  department_id bigint not null references public.departments(id),
  primary key (effective_until, member_id)
);

comment on column public.member_department_history.effective_until is
  'Exclusive end date of the department assignment. The last saved assignment is stored on members.';

create index member_department_history_member_id_idx
  on public.member_department_history (member_id);

alter table public.member_department_history enable row level security;

revoke all on table public.member_department_history from public, anon, authenticated, service_role;
grant select on table public.member_department_history to authenticated, service_role;

create policy member_department_history_read
on public.member_department_history
for select to authenticated
using ((select public.is_read_user()));
