begin;
create table public.coach_favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_key text not null check (length(exercise_key) between 1 and 160),
  name text not null check (length(name) between 1 and 200),
  primary key (user_id, exercise_key)
);
create table public.coach_workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) < 40000),
  created_at timestamptz not null default now()
);
create index coach_workout_plans_owner on public.coach_workout_plans(user_id,created_at desc);
alter table public.coach_favorites enable row level security;
alter table public.coach_workout_plans enable row level security;
revoke all on public.coach_favorites, public.coach_workout_plans from anon, authenticated;
grant select, insert, delete on public.coach_favorites, public.coach_workout_plans to authenticated;
create policy own_coach_favorites on public.coach_favorites to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_coach_plans on public.coach_workout_plans to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create table public.coach_planner_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  requests integer not null,
  primary key (user_id, day)
);
alter table public.coach_planner_usage enable row level security;
revoke all on public.coach_planner_usage from public, anon, authenticated;
create function public.consume_coach_plan_request() returns boolean
language plpgsql security definer set search_path = '' as $$
declare approved boolean;
begin
  if auth.uid() is null then return false; end if;
  insert into public.coach_planner_usage (user_id,day,requests)
  values (auth.uid(),(now() at time zone 'UTC')::date,1)
  on conflict (user_id,day) do update
    set requests = coach_planner_usage.requests + 1
    where coach_planner_usage.requests < 5
  returning true into approved;
  return coalesce(approved,false);
end;
$$;
revoke all on function public.consume_coach_plan_request() from public, anon, authenticated;
grant execute on function public.consume_coach_plan_request() to authenticated;
commit;

