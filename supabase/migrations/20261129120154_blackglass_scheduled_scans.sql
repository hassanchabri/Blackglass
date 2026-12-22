-- =====================================================================
-- Scheduled / recurring scans
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.lab_schedules (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade, -- resolved pool owner, set by trigger below
  url            text not null check (char_length(url) between 10 and 2048),
  label          text check (label is null or char_length(label) <= 120),
  profile        text not null default 'passive' check (profile in ('passive','standard','advanced')),
  frequency      text not null check (frequency in ('daily','weekly')),
  day_of_week    int check (day_of_week between 0 and 6),  -- used when frequency = 'weekly' (0 = Sunday, UTC)
  hour_utc       int not null default 3 check (hour_utc between 0 and 23),
  active         boolean not null default true,
  last_run_at    timestamptz,
  last_status    text,
  next_run_at    timestamptz not null,
  created_at     timestamptz not null default now()
);
create index if not exists lab_schedules_due_idx on public.lab_schedules (next_run_at) where active;
create index if not exists lab_schedules_user_idx on public.lab_schedules (user_id, created_at desc);

-- user_id always resolves to the pool owner, never whatever the client sends,
-- and a pool is capped at 10 active schedules so a cron tick stays bounded.
create or replace function public.lab_schedules_set_owner()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid; active_count int;
begin
  owner := coalesce(public.lab_effective_owner(auth.uid()), auth.uid());
  new.user_id := owner;
  if tg_op = 'INSERT' then
    select count(*) into active_count from public.lab_schedules where user_id = owner and active;
    if active_count >= 10 then
      raise exception 'Schedule limit reached (10 active schedules per account).';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists lab_schedules_owner on public.lab_schedules;
create trigger lab_schedules_owner before insert on public.lab_schedules
  for each row execute function public.lab_schedules_set_owner();

alter table public.lab_schedules enable row level security;
drop policy if exists lab_schedules_select on public.lab_schedules;
create policy lab_schedules_select on public.lab_schedules for select to authenticated
  using (public.lab_effective_owner(auth.uid()) = user_id);
drop policy if exists lab_schedules_insert on public.lab_schedules;
create policy lab_schedules_insert on public.lab_schedules for insert to authenticated
  with check (true); -- trigger forces the real user_id regardless of what's sent
drop policy if exists lab_schedules_update on public.lab_schedules;
create policy lab_schedules_update on public.lab_schedules for update to authenticated
  using (public.lab_effective_owner(auth.uid()) = user_id) with check (public.lab_effective_owner(auth.uid()) = user_id);
drop policy if exists lab_schedules_delete on public.lab_schedules;
create policy lab_schedules_delete on public.lab_schedules for delete to authenticated
  using (public.lab_effective_owner(auth.uid()) = user_id);
revoke all on public.lab_schedules from anon, authenticated;
grant select, insert, update, delete on public.lab_schedules to authenticated;
revoke update (user_id, last_run_at, last_status) on public.lab_schedules from authenticated; -- these are system-managed only

-- ---------------------------------------------------------------------
-- A private place to keep the shared secret that lets pg_cron (via pg_net)
-- and the scheduled-scan-runner function trust each other, without ever
-- putting the value in an env var the browser bundle or any client sees.
-- Not exposed to PostgREST: no grants to anon/authenticated, and it isn't
-- the public schema.
-- ---------------------------------------------------------------------
create schema if not exists private;
create table if not exists private.cron_secrets (
  name  text primary key,
  value text not null
);
revoke all on private.cron_secrets from public, anon, authenticated;
grant usage on schema private to service_role;
grant select on private.cron_secrets to service_role;

insert into private.cron_secrets (name, value)
values ('scheduled_scan_runner', encode(gen_random_bytes(24), 'hex'))
on conflict (name) do nothing;
