begin;
create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','coach','client'))
);
create table public.coach_client_relationships (
  coach_id uuid not null references public.user_roles(user_id) on delete cascade,
  client_id uuid not null references public.user_roles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (coach_id, client_id),
  check (coach_id <> client_id)
);
create index coach_client_by_client on public.coach_client_relationships(client_id);
alter table public.user_roles enable row level security;
alter table public.coach_client_relationships enable row level security;
revoke all on public.user_roles, public.coach_client_relationships from anon, authenticated;
grant select on public.user_roles, public.coach_client_relationships to authenticated;
grant select, insert, update, delete on public.user_roles, public.coach_client_relationships to service_role;
create policy read_own_role on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));
create policy read_own_assignments on public.coach_client_relationships for select to authenticated
  using (coach_id = (select auth.uid()) or client_id = (select auth.uid()));
commit;

