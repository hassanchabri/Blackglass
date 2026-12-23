-- =====================================================================
-- BUG BOUNTY PROGRAMS
-- Lets any signed-in user list a bug bounty program for a domain they
-- control (company_name, program_name, eligibility rules, rules of
-- engagement, required submission info, reward info, contact, safe
-- harbor statement) plus an explicit in/out-of-scope asset list.
--
-- This isn't just a directory: bb_domain_scope_status() + a trigger on
-- lab_targets below mean that if a domain is explicitly marked
-- out-of-scope under an ACTIVE program, BLACKGLASS refuses to let
-- anyone create a scan target for it, regardless of their own
-- self-attestation checkbox. Domains not covered by any program are
-- unaffected and continue to rely on the existing self-attestation flow.
-- =====================================================================

create table if not exists public.bb_programs (
  id                       uuid primary key default gen_random_uuid(),
  owner_id                 uuid not null references auth.users(id) on delete cascade,
  company_name             text not null check (char_length(company_name) between 1 and 160),
  program_name             text not null check (char_length(program_name) between 1 and 160),
  status                   text not null default 'draft' check (status in ('draft','active','paused','closed')),
  summary                  text,
  eligibility_rules        jsonb not null default '[]'::jsonb,
  rules_of_engagement      jsonb not null default '[]'::jsonb,
  required_submission_info text,
  reward_info              text,
  safe_harbor_statement    text,
  contact_email            text check (contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
drop trigger if exists bb_programs_touch on public.bb_programs;
create trigger bb_programs_touch before update on public.bb_programs
  for each row execute function public.touch_updated_at();

create index if not exists bb_programs_owner_idx on public.bb_programs (owner_id);
create index if not exists bb_programs_status_idx on public.bb_programs (status) where status = 'active';

alter table public.bb_programs enable row level security;
drop policy if exists bb_programs_select on public.bb_programs;
create policy bb_programs_select on public.bb_programs for select to authenticated
  using (status = 'active' or owner_id = (select auth.uid()));
drop policy if exists bb_programs_insert on public.bb_programs;
create policy bb_programs_insert on public.bb_programs for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists bb_programs_update on public.bb_programs;
create policy bb_programs_update on public.bb_programs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists bb_programs_delete on public.bb_programs;
create policy bb_programs_delete on public.bb_programs for delete to authenticated
  using (owner_id = (select auth.uid()));
revoke all on public.bb_programs from anon, authenticated;
grant select, insert, update, delete on public.bb_programs to authenticated;
revoke update (owner_id, created_at) on public.bb_programs from authenticated;

-- a user can list a reasonable number of programs, not unlimited
create or replace function public.bb_programs_cap()
returns trigger language plpgsql security definer set search_path = public as $$
declare cnt int;
begin
  if tg_op = 'INSERT' then
    select count(*) into cnt from public.bb_programs where owner_id = new.owner_id;
    if cnt >= 20 then
      raise exception 'Program limit reached (20 per account).';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists bb_programs_cap on public.bb_programs;
create trigger bb_programs_cap before insert on public.bb_programs
  for each row execute function public.bb_programs_cap();
revoke all on function public.bb_programs_cap() from public, anon, authenticated;

create table if not exists public.bb_program_scope (
  id          uuid primary key default gen_random_uuid(),
  program_id  uuid not null references public.bb_programs(id) on delete cascade,
  asset_type  text not null check (asset_type in ('domain','wildcard_domain','ip','url','mobile_app','other')),
  asset_value text not null check (char_length(asset_value) between 1 and 253),
  in_scope    boolean not null default true,
  notes       text,
  created_at  timestamptz not null default now()
);
create index if not exists bb_program_scope_program_idx on public.bb_program_scope (program_id);

alter table public.bb_program_scope enable row level security;
drop policy if exists bb_program_scope_select on public.bb_program_scope;
create policy bb_program_scope_select on public.bb_program_scope for select to authenticated
  using (exists (select 1 from public.bb_programs p where p.id = program_id and (p.status = 'active' or p.owner_id = (select auth.uid()))));
drop policy if exists bb_program_scope_insert on public.bb_program_scope;
create policy bb_program_scope_insert on public.bb_program_scope for insert to authenticated
  with check (exists (select 1 from public.bb_programs p where p.id = program_id and p.owner_id = (select auth.uid())));
drop policy if exists bb_program_scope_update on public.bb_program_scope;
create policy bb_program_scope_update on public.bb_program_scope for update to authenticated
  using (exists (select 1 from public.bb_programs p where p.id = program_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.bb_programs p where p.id = program_id and p.owner_id = (select auth.uid())));
drop policy if exists bb_program_scope_delete on public.bb_program_scope;
create policy bb_program_scope_delete on public.bb_program_scope for delete to authenticated
  using (exists (select 1 from public.bb_programs p where p.id = program_id and p.owner_id = (select auth.uid())));
revoke all on public.bb_program_scope from anon, authenticated;
grant select, insert, update, delete on public.bb_program_scope to authenticated;

create or replace function public.bb_program_scope_cap()
returns trigger language plpgsql security definer set search_path = public as $$
declare cnt int;
begin
  if tg_op = 'INSERT' then
    select count(*) into cnt from public.bb_program_scope where program_id = new.program_id;
    if cnt >= 200 then
      raise exception 'Scope list limit reached (200 entries per program).';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists bb_program_scope_cap on public.bb_program_scope;
create trigger bb_program_scope_cap before insert on public.bb_program_scope
  for each row execute function public.bb_program_scope_cap();
revoke all on function public.bb_program_scope_cap() from public, anon, authenticated;

-- =====================================================================
-- Scope matching + scan-time enforcement
-- =====================================================================

create or replace function public.bb_extract_host(p_url text)
returns text language sql immutable set search_path = public as $$
  select lower(
    regexp_replace(
      regexp_replace(trim(p_url), '^[a-zA-Z][a-zA-Z0-9+.-]*://', ''),
      '^([^/:?#]+).*$', '\1'
    )
  );
$$;
revoke all on function public.bb_extract_host(text) from public, anon;
grant execute on function public.bb_extract_host(text) to authenticated, service_role;

create or replace function public.bb_domain_scope_status(p_host text)
returns table(program_id uuid, program_name text, company_name text, in_scope boolean, asset_value text)
language sql stable security definer set search_path = public as $$
  select p.id, p.program_name, p.company_name, s.in_scope, s.asset_value
  from public.bb_program_scope s
  join public.bb_programs p on p.id = s.program_id
  where p.status = 'active'
    and (
      (s.asset_type = 'domain' and lower(s.asset_value) = p_host)
      or (s.asset_type = 'wildcard_domain' and (p_host = lower(s.asset_value) or p_host like '%.' || lower(s.asset_value)))
    );
$$;
revoke all on function public.bb_domain_scope_status(text) from public, anon;
grant execute on function public.bb_domain_scope_status(text) to authenticated;

create or replace function public.lab_targets_check_bb_scope()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  host text;
  blocked record;
begin
  host := public.bb_extract_host(new.url);
  select * into blocked from public.bb_domain_scope_status(host) where in_scope = false limit 1;
  if found then
    raise exception 'This target (%) is explicitly listed as OUT OF SCOPE under the "%" bug bounty program (%). Scanning it here is not authorized.',
      host, blocked.program_name, blocked.company_name;
  end if;
  return new;
end $$;

drop trigger if exists lab_targets_bb_scope_check on public.lab_targets;
create trigger lab_targets_bb_scope_check before insert or update on public.lab_targets
  for each row execute function public.lab_targets_check_bb_scope();
revoke all on function public.lab_targets_check_bb_scope() from public, anon, authenticated;
