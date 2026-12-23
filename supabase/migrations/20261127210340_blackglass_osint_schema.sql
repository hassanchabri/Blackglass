-- =====================================================================
-- BLACKGLASS : OSINT Reconnaissance module
-- Passive/public-record lookups (DNS, RDAP, certificate transparency,
-- derived subdomains, security.txt). Free and unlimited — does not draw
-- on scan credits or the one-time free scan, since it performs no active
-- probing of the target beyond a single, standard security.txt fetch.
-- =====================================================================

create table if not exists public.lab_osint_lookups (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  domain            text not null check (char_length(domain) between 1 and 253),
  authorized        boolean not null default false,
  status            text not null default 'running' check (status in ('running','completed','failed')),
  dns               jsonb,
  rdap              jsonb,
  certs             jsonb,
  subdomains        jsonb,
  security_contact  jsonb,
  checks_run        jsonb not null default '[]'::jsonb,
  error             text,
  created_at        timestamptz not null default now(),
  finished_at       timestamptz
);
create index if not exists lab_osint_lookups_user_idx on public.lab_osint_lookups (user_id, created_at desc);

alter table public.lab_osint_lookups enable row level security;
drop policy if exists lab_osint_lookups_select_own on public.lab_osint_lookups;
create policy lab_osint_lookups_select_own on public.lab_osint_lookups for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.lab_osint_lookups from anon, authenticated;
grant select on public.lab_osint_lookups to authenticated;   -- all writes are server-side (service role)

-- Simple per-user rate limit check: is the user allowed to start another
-- OSINT lookup right now? Prevents hammering third-party lookup services.
create or replace function public.lab_osint_can_run(p_user uuid)
returns table(allowed boolean, retry_after_seconds integer)
language sql stable security definer set search_path = public as $$
  select
    coalesce(extract(epoch from (now() - max(created_at))) >= 8, true),
    greatest(0, 8 - coalesce(extract(epoch from (now() - max(created_at)))::integer, 8))
  from public.lab_osint_lookups where user_id = p_user;
$$;
revoke all on function public.lab_osint_can_run(uuid) from public, anon, authenticated;
grant execute on function public.lab_osint_can_run(uuid) to service_role;
