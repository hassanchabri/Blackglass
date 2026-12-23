create table if not exists public.lab_credits (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  free_scan_used   boolean not null default false,
  paid_credits     numeric(8,2) not null default 0 check (paid_credits >= -5),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
drop trigger if exists lab_credits_touch on public.lab_credits;
create trigger lab_credits_touch before update on public.lab_credits
  for each row execute function public.touch_updated_at();

alter table public.lab_credits enable row level security;
drop policy if exists lab_credits_select_own on public.lab_credits;
create policy lab_credits_select_own on public.lab_credits for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.lab_credits from anon, authenticated;
grant select on public.lab_credits to authenticated;

create or replace function public.handle_new_user_lab()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.lab_credits (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created_lab on auth.users;
create trigger on_auth_user_created_lab after insert on auth.users
  for each row execute function public.handle_new_user_lab();
revoke all on function public.handle_new_user_lab() from public, anon, authenticated;

alter table public.plans add column if not exists kind text not null default 'subscription'
  check (kind in ('subscription','lab_credits'));
alter table public.plans add column if not exists lab_credit_amount numeric(8,2);

insert into public.plans (id, name, tagline, price_kobo, features, limits, tier, kind, lab_credit_amount) values
 ('lab_500', '500 Lab Credits', 'Top up your Cybersecurity Lab balance', 500000,
   '["500 scan credits","Credits never expire","Stack with existing balance"]'::jsonb,
   '{}'::jsonb, 100, 'lab_credits', 500)
on conflict (id) do nothing;

create table if not exists public.lab_targets (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  url               text not null check (char_length(url) between 10 and 2048),
  label             text check (label is null or char_length(label) <= 120),
  authorized        boolean not null default false,
  authorized_at     timestamptz,
  created_at        timestamptz not null default now()
);
create index if not exists lab_targets_user_idx on public.lab_targets (user_id, created_at desc);

alter table public.lab_targets enable row level security;
drop policy if exists lab_targets_own on public.lab_targets;
create policy lab_targets_own on public.lab_targets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and authorized = true);
revoke all on public.lab_targets from anon, authenticated;
grant select, insert on public.lab_targets to authenticated;

create table if not exists public.lab_scans (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  target_id          uuid not null references public.lab_targets(id) on delete cascade,
  profile            text not null default 'passive' check (profile in ('passive','standard','advanced')),
  status             text not null default 'running' check (status in ('running','completed','failed','cancelled')),
  resolved_ip        text,
  checks_run         jsonb not null default '[]'::jsonb,
  credits_charged    numeric(8,2),
  seconds_used       integer,
  error              text,
  started_at         timestamptz not null default now(),
  finished_at        timestamptz
);
create index if not exists lab_scans_user_idx on public.lab_scans (user_id, started_at desc);

alter table public.lab_scans enable row level security;
drop policy if exists lab_scans_select_own on public.lab_scans;
create policy lab_scans_select_own on public.lab_scans for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.lab_scans from anon, authenticated;
grant select on public.lab_scans to authenticated;

create table if not exists public.lab_findings (
  id                   uuid primary key default gen_random_uuid(),
  scan_id              uuid not null references public.lab_scans(id) on delete cascade,
  user_id              uuid not null references auth.users(id) on delete cascade,
  title                text not null,
  category             text not null,
  severity             text not null check (severity in ('critical','high','medium','low','informational')),
  confidence           text not null check (confidence in ('confirmed','probable','possible')),
  affected_endpoint    text,
  evidence             text not null,
  technical_explanation text,
  potential_impact     text,
  verification_steps   text,
  remediation          text,
  owasp_reference       text,
  status               text not null default 'new' check (status in ('new','confirmed','false_positive','fixed')),
  credit_cost          numeric(4,2) not null default 0,
  created_at           timestamptz not null default now()
);
create index if not exists lab_findings_scan_idx on public.lab_findings (scan_id);
create index if not exists lab_findings_user_idx on public.lab_findings (user_id, created_at desc);

alter table public.lab_findings enable row level security;
drop policy if exists lab_findings_select_own on public.lab_findings;
create policy lab_findings_select_own on public.lab_findings for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists lab_findings_update_status on public.lab_findings;
create policy lab_findings_update_status on public.lab_findings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.lab_findings from anon, authenticated;
grant select on public.lab_findings to authenticated;
grant update (status) on public.lab_findings to authenticated;

create or replace function public.lab_can_scan(p_user uuid)
returns table(allowed boolean, reason text, free_scan_used boolean, paid_credits numeric)
language sql stable security definer set search_path = public as $$
  select
    (not c.free_scan_used) or c.paid_credits > 0,
    case
      when not c.free_scan_used then 'free_scan_available'
      when c.paid_credits > 0 then 'has_credits'
      else 'no_credits'
    end,
    c.free_scan_used, c.paid_credits
  from public.lab_credits c where c.user_id = p_user;
$$;
revoke all on function public.lab_can_scan(uuid) from public, anon, authenticated;
grant execute on function public.lab_can_scan(uuid) to service_role;

create or replace function public.my_lab_credits()
returns table(free_scan_used boolean, paid_credits numeric)
language sql stable security definer set search_path = public as $$
  select free_scan_used, paid_credits from public.lab_credits where user_id = auth.uid();
$$;
revoke all on function public.my_lab_credits() from public, anon;
grant execute on function public.my_lab_credits() to authenticated;

create or replace function public.fulfill_lab_credit_purchase(p_reference text)
returns text language plpgsql security definer set search_path = public as $$
declare tx public.payment_transactions; pl public.plans;
begin
  select * into tx from public.payment_transactions where reference = p_reference for update;
  if not found or tx.status <> 'success' then return 'not_eligible'; end if;

  select * into pl from public.plans where id = tx.plan_id and kind = 'lab_credits';
  if not found then return 'not_a_credit_pack'; end if;

  if exists (select 1 from public.billing_history where transaction_id = tx.id) then
    return 'already_applied';
  end if;

  insert into public.lab_credits (user_id, paid_credits) values (tx.user_id, pl.lab_credit_amount)
  on conflict (user_id) do update set paid_credits = public.lab_credits.paid_credits + excluded.paid_credits;

  insert into public.billing_history (user_id, transaction_id, plan_id, description, amount_kobo, currency, period_start, period_end)
  values (tx.user_id, tx.id, tx.plan_id, pl.name, tx.amount_kobo, tx.currency, now(), now());

  return 'applied';
end $$;
revoke all on function public.fulfill_lab_credit_purchase(text) from public, anon, authenticated;
grant execute on function public.fulfill_lab_credit_purchase(text) to service_role;

create or replace function public.bill_scan(p_scan_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare s public.lab_scans; total numeric(8,2);
begin
  select * into s from public.lab_scans where id = p_scan_id for update;
  if not found then return 'unknown_scan'; end if;
  if s.credits_charged is not null then return 'already_billed'; end if;

  select coalesce(sum(credit_cost), 0) into total from public.lab_findings where scan_id = p_scan_id;

  update public.lab_scans set credits_charged = total where id = p_scan_id;

  update public.lab_credits
     set free_scan_used = true,
         paid_credits = case when free_scan_used then paid_credits - total else paid_credits end
   where user_id = s.user_id;

  return 'billed';
end $$;
revoke all on function public.bill_scan(uuid) from public, anon, authenticated;
grant execute on function public.bill_scan(uuid) to service_role;
