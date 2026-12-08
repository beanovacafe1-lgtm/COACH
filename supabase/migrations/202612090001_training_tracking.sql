begin;

create function public.coach_valid_weak_points(points text[]) returns boolean
language sql immutable security invoker set search_path = '' as $$
  select cardinality(points) <= 10
    and not exists(select from unnest(points) as p(value) where value is null or length(btrim(value)) not between 1 and 80);
$$;
revoke all on function public.coach_valid_weak_points(text[]) from public, anon;
grant execute on function public.coach_valid_weak_points(text[]) to authenticated;

create table public.coach_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  goal text not null check (goal in ('Strength','Build muscle','General fitness')),
  level text not null check (level in ('Beginner','Intermediate','Advanced')),
  days_per_week smallint not null check (days_per_week between 1 and 7),
  session_minutes smallint not null check (session_minutes between 15 and 120),
  equipment text[] not null check (
    cardinality(equipment) between 1 and 7 and array_position(equipment,null) is null and
    equipment <@ array['bodyweight','dumbbell','bench','cable','machine','barbell','gym']::text[]
  ),
  injuries text not null default '' check (length(injuries) <= 400),
  weak_points text[] not null default '{}' check (public.coach_valid_weak_points(weak_points)),
  use_detected_weak_points boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.coach_profiles enable row level security;
revoke all on public.coach_profiles from anon, authenticated;
grant select, insert on public.coach_profiles to authenticated;
grant update (goal,level,days_per_week,session_minutes,equipment,injuries,weak_points,use_detected_weak_points,updated_at) on public.coach_profiles to authenticated;
create policy coach_profiles_select on public.coach_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy coach_profiles_insert on public.coach_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy coach_profiles_update on public.coach_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table public.coach_workout_plans
  add column plan_version int not null default 1 check (plan_version in (1,2)),
  add column is_active boolean not null default false;
grant update (is_active) on public.coach_workout_plans to authenticated;
create unique index coach_one_active_plan on public.coach_workout_plans(user_id) where is_active;

create function public.set_active_coach_plan(target uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare owner uuid := auth.uid();
begin
  if owner is null then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner::text, 0));
  if not exists(select 1 from public.coach_workout_plans where id = target and user_id = owner) then
    return false;
  end if;
  update public.coach_workout_plans set is_active=false where user_id=owner and is_active and id<>target;
  update public.coach_workout_plans set is_active=true where user_id=owner and id=target;
  return found;
end;
$$;
revoke all on function public.set_active_coach_plan(uuid) from public, anon;
grant execute on function public.set_active_coach_plan(uuid) to authenticated;

alter table public.coach_workout_plans add constraint coach_plan_owner_key unique(id,user_id);

create table public.coach_workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan_id uuid,
  day_index smallint not null check(day_index between 0 and 6),
  started_at timestamptz not null default now(),
  ended_at timestamptz check(ended_at >= started_at),
  notes text check(length(notes) <= 500),
  unique(id,user_id),
  foreign key(plan_id,user_id) references public.coach_workout_plans(id,user_id) on delete set null(plan_id)
);
create unique index coach_open_workout_day on public.coach_workout_sessions(user_id,plan_id,day_index)
  where ended_at is null and plan_id is not null;
create index coach_sessions_owner_time on public.coach_workout_sessions(user_id,started_at desc);

create table public.coach_session_sets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_key text not null check(length(exercise_key) between 1 and 130),
  set_number smallint not null check(set_number between 1 and 30),
  weight numeric(7,2) check(weight >= 0),
  reps smallint check(reps between 1 and 500),
  hold_seconds int check(hold_seconds between 1 and 3600),
  form_score smallint check(form_score between 0 and 100),
  pain_flag boolean not null default false,
  created_at timestamptz not null default now(),
  unique(session_id,exercise_key,set_number),
  check(reps is null or hold_seconds is null),
  foreign key(session_id,user_id) references public.coach_workout_sessions(id,user_id) on delete cascade
);
create index coach_sets_owner_time on public.coach_session_sets(user_id,created_at desc);

alter table public.coach_workout_sessions enable row level security;
alter table public.coach_session_sets enable row level security;
revoke all on public.coach_workout_sessions,public.coach_session_sets from anon, authenticated;
grant select,insert on public.coach_workout_sessions to authenticated;
grant update(ended_at,notes) on public.coach_workout_sessions to authenticated;
grant select,insert,delete on public.coach_session_sets to authenticated;
grant update(weight,reps,hold_seconds,form_score,pain_flag) on public.coach_session_sets to authenticated;
create policy coach_sessions_own on public.coach_workout_sessions to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy coach_sets_own on public.coach_session_sets to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create table public.coach_exercise_prefs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_key text not null check(length(exercise_key) between 1 and 130),
  skip_guide boolean not null default false,
  primary key(user_id,exercise_key)
);
alter table public.coach_exercise_prefs enable row level security;
revoke all on public.coach_exercise_prefs from anon,authenticated;
grant select,insert on public.coach_exercise_prefs to authenticated;
grant update(exercise_key,skip_guide) on public.coach_exercise_prefs to authenticated;
create policy coach_exercise_prefs_own on public.coach_exercise_prefs to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create function public.coach_valid_mistakes(value jsonb) returns boolean
language sql immutable security invoker set search_path='' as $$
  select case when jsonb_typeof(value)='object' and pg_column_size(value)<4000 then
    not exists(select from jsonb_each(value) as item(key,val) where
      key !~ '^[A-Za-z][A-Za-z0-9]*[.][A-Za-z][A-Za-z0-9]*$'
      or jsonb_typeof(val)<>'number' or val::text !~ '^[0-9]{1,4}$')
    else false end;
$$;
revoke all on function public.coach_valid_mistakes(jsonb) from public,anon;
grant execute on function public.coach_valid_mistakes(jsonb) to authenticated;

create table public.coach_form_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid,
  exercise_key text not null check(length(exercise_key) between 1 and 130),
  pattern text not null check(pattern ~ '^[A-Za-z]{1,30}$'),
  analysis_level text not null check(analysis_level in ('full','partial','limited')),
  view text not null check(view in ('front','side')),
  reps int not null default 0 check(reps between 0 and 1000),
  clean_reps int not null default 0 check(clean_reps between 0 and reps),
  hold_seconds int check(hold_seconds between 0 and 3600),
  best_hold_seconds int check(best_hold_seconds between 0 and hold_seconds),
  form_score smallint check(form_score between 0 and 100),
  mistakes jsonb not null default '{}' check(public.coach_valid_mistakes(mistakes)),
  created_at timestamptz not null default now(),
  foreign key(session_id,user_id) references public.coach_workout_sessions(id,user_id) on delete cascade
);
create index coach_form_owner_time on public.coach_form_sessions(user_id,created_at desc);
alter table public.coach_form_sessions enable row level security;
revoke all on public.coach_form_sessions from anon,authenticated;
grant select,insert,delete on public.coach_form_sessions to authenticated;
create policy coach_form_sessions_own on public.coach_form_sessions to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create function public.save_coach_form_set(target_session uuid,target_set smallint,summary jsonb,reported_pain boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  owner uuid := auth.uid();
  result public.coach_session_sets;
  score smallint := (summary->>'form_score')::smallint;
begin
  if owner is null then raise exception 'Sign in first'; end if;
  perform 1 from public.coach_workout_sessions
    where id=target_session and user_id=owner and ended_at is null for share;
  if not found then raise exception 'Workout is unavailable'; end if;
  insert into public.coach_session_sets(session_id,exercise_key,set_number,form_score,pain_flag)
    values(target_session,summary->>'exercise_key',target_set,score,reported_pain)
    on conflict(session_id,exercise_key,set_number) do update
      set form_score=coalesce(excluded.form_score,coach_session_sets.form_score),
          pain_flag=coach_session_sets.pain_flag or excluded.pain_flag
    returning * into result;
  if (summary->>'reps')::int > 0 or coalesce((summary->>'hold_seconds')::int,0) > 0 then
    insert into public.coach_form_sessions(session_id,exercise_key,pattern,analysis_level,view,reps,clean_reps,hold_seconds,best_hold_seconds,form_score,mistakes)
      values(target_session,summary->>'exercise_key',summary->>'pattern',summary->>'analysis_level',summary->>'view',
        (summary->>'reps')::int,(summary->>'clean_reps')::int,(summary->>'hold_seconds')::int,(summary->>'best_hold_seconds')::int,score,summary->'mistakes');
  end if;
  return to_jsonb(result);
end;
$$;
revoke all on function public.save_coach_form_set(uuid,smallint,jsonb,boolean) from public,anon;
grant execute on function public.save_coach_form_set(uuid,smallint,jsonb,boolean) to authenticated;

create table public.coach_weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start date not null check(extract(isodow from week_start)=1),
  summary text not null check(length(summary) between 1 and 600),
  suggestions jsonb not null default '[]' check(jsonb_typeof(suggestions)='array' and pg_column_size(suggestions)<4000),
  created_at timestamptz not null default now(),
  unique(user_id,week_start)
);
alter table public.coach_weekly_reviews enable row level security;
revoke all on public.coach_weekly_reviews from anon,authenticated;
grant select,insert on public.coach_weekly_reviews to authenticated;
create policy coach_reviews_own on public.coach_weekly_reviews to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create table public.coach_review_usage(
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  primary key(user_id,day)
);
alter table public.coach_review_usage enable row level security;
revoke all on public.coach_review_usage from public,anon,authenticated;

create function public.consume_coach_review_request() returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then return false; end if;
  insert into public.coach_review_usage(user_id,day)
    values(auth.uid(),(now() at time zone 'UTC')::date) on conflict do nothing;
  return found;
end;
$$;
revoke all on function public.consume_coach_review_request() from public,anon,authenticated;
grant execute on function public.consume_coach_review_request() to authenticated;

commit;







