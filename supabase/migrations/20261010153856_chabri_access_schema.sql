create extension if not exists pgcrypto;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

create table if not exists public.plans (
  id                 text primary key check (id ~ '^[a-z0-9_-]+$'),
  name               text not null,
  tagline            text,
  price_kobo         integer not null default 0 check (price_kobo >= 0),
  currency           text not null default 'NGN',
  billing_interval   text not null default 'month' check (billing_interval in ('month','year')),
  paystack_plan_code text,
  features           jsonb not null default '[]'::jsonb,
  limits             jsonb not null default '{}'::jsonb,
  tier               integer not null unique,
  highlighted        boolean not null default false,
  active             boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
drop trigger if exists plans_touch on public.plans;
create trigger plans_touch before update on public.plans
  for each row execute function public.touch_updated_at();

alter table public.plans enable row level security;
drop policy if exists plans_read on public.plans;
create policy plans_read on public.plans for select to anon, authenticated using (active);
revoke all on public.plans from anon, authenticated;
grant select on public.plans to anon, authenticated;

insert into public.plans (id, name, tagline, price_kobo, features, limits, tier, highlighted) values
 ('free',    'Free',    'Try CHABRI ACCESS at no cost',   0,
   '["Basic access","1 project","Community support"]'::jsonb,
   '{"projects":1,"requests_per_month":50}'::jsonb, 0, false),
 ('pro',     'Pro',     'More features, higher limits',   500000,
   '["Everything in Free","10 projects","2,000 requests a month","Email support"]'::jsonb,
   '{"projects":10,"requests_per_month":2000}'::jsonb, 1, true),
 ('premium', 'Premium', 'Full access with priority help', 1500000,
   '["Everything in Pro","Unlimited projects","20,000 requests a month","Priority support","Early access to new tools"]'::jsonb,
   '{"projects":-1,"requests_per_month":20000}'::jsonb, 2, false)
on conflict (id) do nothing;

create table if not exists public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  email             text not null,
  full_name         text not null check (char_length(full_name) between 1 and 120),
  phone             text check (phone is null or phone ~ '^\+?[0-9 \-]{7,20}$'),
  company           text check (company is null or char_length(company) <= 120),
  email_verified_at timestamptz,
  terms_accepted_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists profiles_email_idx on public.profiles (lower(email));
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone, company) on public.profiles to authenticated;

create table if not exists public.subscriptions (
  id                         uuid primary key default gen_random_uuid(),
  user_id                    uuid not null unique references auth.users(id) on delete cascade,
  plan_id                    text not null default 'free' references public.plans(id),
  status                     text not null default 'active' check (status in ('active','past_due','canceled','expired')),
  current_period_start       timestamptz,
  current_period_end         timestamptz,
  cancel_at_period_end       boolean not null default false,
  provider                   text not null default 'paystack',
  provider_customer_code     text,
  provider_subscription_code text,
  provider_email_token       text,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);
drop trigger if exists subscriptions_touch on public.subscriptions;
create trigger subscriptions_touch before update on public.subscriptions
  for each row execute function public.touch_updated_at();

alter table public.subscriptions enable row level security;
drop policy if exists subscriptions_select_own on public.subscriptions;
create policy subscriptions_select_own on public.subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.subscriptions from anon, authenticated;
grant select (id, user_id, plan_id, status, current_period_start, current_period_end,
              cancel_at_period_end, created_at, updated_at)
  on public.subscriptions to authenticated;

create table if not exists public.payment_transactions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  plan_id          text not null references public.plans(id),
  reference        text not null unique,
  amount_kobo      integer not null check (amount_kobo > 0),
  currency         text not null default 'NGN',
  status           text not null default 'pending' check (status in ('pending','success','failed','abandoned')),
  provider         text not null default 'paystack',
  channel          text,
  gateway_response text,
  paid_at          timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists payment_tx_user_idx on public.payment_transactions (user_id, created_at desc);
drop trigger if exists payment_tx_touch on public.payment_transactions;
create trigger payment_tx_touch before update on public.payment_transactions
  for each row execute function public.touch_updated_at();

alter table public.payment_transactions enable row level security;
drop policy if exists payment_tx_select_own on public.payment_transactions;
create policy payment_tx_select_own on public.payment_transactions for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.payment_transactions from anon, authenticated;
grant select (id, user_id, plan_id, reference, amount_kobo, currency, status, channel, paid_at, created_at)
  on public.payment_transactions to authenticated;

create table if not exists public.billing_history (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  transaction_id uuid not null unique references public.payment_transactions(id) on delete cascade,
  plan_id        text not null references public.plans(id),
  description    text not null,
  amount_kobo    integer not null,
  currency       text not null,
  period_start   timestamptz not null,
  period_end     timestamptz not null,
  created_at     timestamptz not null default now()
);
create index if not exists billing_user_idx on public.billing_history (user_id, created_at desc);

alter table public.billing_history enable row level security;
drop policy if exists billing_select_own on public.billing_history;
create policy billing_select_own on public.billing_history for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.billing_history from anon, authenticated;
grant select on public.billing_history to authenticated;

create table if not exists public.webhook_events (
  id           uuid primary key default gen_random_uuid(),
  event_key    text not null unique,
  event_type   text not null,
  payload      jsonb not null,
  received_at  timestamptz not null default now(),
  processed_at timestamptz
);
alter table public.webhook_events enable row level security;
revoke all on public.webhook_events from anon, authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare accepted timestamptz;
begin
  begin
    accepted := nullif(new.raw_user_meta_data->>'terms_accepted_at','')::timestamptz;
  exception when others then
    accepted := null;
  end;

  insert into public.profiles (id, email, full_name, email_verified_at, terms_accepted_at)
  values (
    new.id,
    new.email,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''), split_part(new.email,'@',1)), 120),
    new.email_confirmed_at,
    accepted
  );

  insert into public.subscriptions (user_id, plan_id, status) values (new.id, 'free', 'active');
  return new;
end $$;

create or replace function public.handle_user_updated()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
     set email = new.email, email_verified_at = new.email_confirmed_at
   where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated after update of email, email_confirmed_at on auth.users
  for each row execute function public.handle_user_updated();

revoke all on function public.handle_new_user()     from public, anon, authenticated;
revoke all on function public.handle_user_updated() from public, anon, authenticated;

create or replace function public.effective_plan(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((
    select s.plan_id
      from public.subscriptions s
     where s.user_id = p_user
       and s.status in ('active','past_due')
       and (s.plan_id = 'free' or s.current_period_end > now())
  ), 'free');
$$;
revoke all on function public.effective_plan(uuid) from public, anon, authenticated;
grant execute on function public.effective_plan(uuid) to service_role;

drop function if exists public.my_entitlement();
create function public.my_entitlement()
returns table (
  plan_id text, status text,
  current_period_start timestamptz, current_period_end timestamptz,
  cancel_at_period_end boolean, is_recurring boolean
)
language sql stable security definer set search_path = public as $$
  select public.effective_plan(s.user_id),
         case when s.plan_id <> 'free' and (s.current_period_end is null or s.current_period_end <= now())
              then 'expired' else s.status end,
         s.current_period_start, s.current_period_end, s.cancel_at_period_end,
         (s.provider_subscription_code is not null)
    from public.subscriptions s
   where s.user_id = auth.uid();
$$;
revoke all on function public.my_entitlement() from public, anon;
grant execute on function public.my_entitlement() to authenticated;

create or replace function public.user_has_plan(min_plan text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and coalesce((select tier from public.plans where id = public.effective_plan(auth.uid())), 0)
      >= coalesce((select tier from public.plans where id = min_plan), 2147483647);
$$;
revoke all on function public.user_has_plan(text) from public, anon;
grant execute on function public.user_has_plan(text) to authenticated;

create or replace function public.fulfill_payment(
  p_reference         text,
  p_amount_kobo       integer,
  p_currency          text,
  p_channel           text,
  p_paid_at           timestamptz,
  p_gateway_response  text default null,
  p_customer_code     text default null
) returns text
language plpgsql security definer set search_path = public as $$
declare
  tx        public.payment_transactions;
  pl        public.plans;
  sub       public.subscriptions;
  start_at  timestamptz;
  end_at    timestamptz;
  same_plan boolean := false;
begin
  select * into tx from public.payment_transactions where reference = p_reference for update;
  if not found then return 'unknown_reference'; end if;
  if tx.status = 'success' then return 'already_processed'; end if;

  select * into pl from public.plans where id = tx.plan_id;
  if not found or pl.price_kobo <= 0
     or p_amount_kobo <> pl.price_kobo
     or upper(p_currency) <> upper(pl.currency) then
    update public.payment_transactions
       set status = 'failed',
           gateway_response = 'amount_or_currency_mismatch (needs manual review)'
     where id = tx.id;
    return 'amount_mismatch';
  end if;

  start_at := coalesce(p_paid_at, now());
  select * into sub from public.subscriptions where user_id = tx.user_id for update;
  if found then
    same_plan := (sub.plan_id = tx.plan_id);
    if same_plan and sub.status = 'active' and sub.current_period_end > now() then
      start_at := sub.current_period_end;
    end if;
  end if;

  end_at := start_at + case pl.billing_interval when 'year' then interval '1 year' else interval '1 month' end;

  update public.payment_transactions
     set status = 'success', channel = p_channel,
         paid_at = coalesce(p_paid_at, now()), gateway_response = p_gateway_response
   where id = tx.id;

  insert into public.subscriptions
    (user_id, plan_id, status, current_period_start, current_period_end, cancel_at_period_end, provider_customer_code)
  values
    (tx.user_id, tx.plan_id, 'active', start_at, end_at, false, p_customer_code)
  on conflict (user_id) do update set
    plan_id                    = excluded.plan_id,
    status                     = 'active',
    current_period_start       = excluded.current_period_start,
    current_period_end         = excluded.current_period_end,
    cancel_at_period_end       = false,
    provider_customer_code     = coalesce(excluded.provider_customer_code, public.subscriptions.provider_customer_code),
    provider_subscription_code = case when same_plan then public.subscriptions.provider_subscription_code else null end,
    provider_email_token       = case when same_plan then public.subscriptions.provider_email_token else null end;

  insert into public.billing_history
    (user_id, transaction_id, plan_id, description, amount_kobo, currency, period_start, period_end)
  values
    (tx.user_id, tx.id, tx.plan_id,
     pl.name || ' plan, ' || to_char(start_at, 'DD Mon YYYY') || ' to ' || to_char(end_at, 'DD Mon YYYY'),
     pl.price_kobo, pl.currency, start_at, end_at);

  return 'fulfilled';
end $$;
revoke all on function public.fulfill_payment(text, integer, text, text, timestamptz, text, text)
  from public, anon, authenticated;
grant execute on function public.fulfill_payment(text, integer, text, text, timestamptz, text, text)
  to service_role;
