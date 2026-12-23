-- =====================================================================
-- API KEYS: server-generated bearer tokens for the public scan API.
-- Only the sha256 hash is ever stored; the raw key is returned once,
-- at creation, by lab_create_api_key() and never persisted anywhere.
-- =====================================================================
create table if not exists public.lab_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  key_prefix text not null,
  key_hash text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked boolean not null default false
);
create unique index if not exists lab_api_keys_hash_idx on public.lab_api_keys (key_hash);
create index if not exists lab_api_keys_user_idx on public.lab_api_keys (user_id, created_at desc);

alter table public.lab_api_keys enable row level security;
drop policy if exists lab_api_keys_select on public.lab_api_keys;
create policy lab_api_keys_select on public.lab_api_keys for select to authenticated
  using (lab_effective_owner(auth.uid()) = user_id);
drop policy if exists lab_api_keys_update on public.lab_api_keys;
create policy lab_api_keys_update on public.lab_api_keys for update to authenticated
  using (lab_effective_owner(auth.uid()) = user_id) with check (lab_effective_owner(auth.uid()) = user_id);
revoke all on public.lab_api_keys from anon, authenticated;
grant select on public.lab_api_keys to authenticated;
grant update (revoked) on public.lab_api_keys to authenticated;   -- revoke only; creation goes through the RPC below

create or replace function public.lab_create_api_key(p_name text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare owner uuid; raw text; keycount int;
begin
  owner := coalesce(public.lab_effective_owner(auth.uid()), auth.uid());
  select count(*) into keycount from public.lab_api_keys where user_id = owner and not revoked;
  if keycount >= 10 then
    raise exception 'API key limit reached (10 active keys per account).';
  end if;
  raw := 'bgk_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.lab_api_keys (user_id, name, key_prefix, key_hash)
  values (owner, coalesce(nullif(trim(p_name), ''), 'API key'), left(raw, 12), encode(extensions.digest(raw, 'sha256'), 'hex'));
  return raw;
end $$;
revoke all on function public.lab_create_api_key(text) from public, anon;
grant execute on function public.lab_create_api_key(text) to authenticated;

-- =====================================================================
-- WEBHOOKS: notify an external URL (HMAC-SHA256 signed) when a scan
-- completes. The secret is generated server-side on insert (any client
-- value is overwritten) and returned to the client once, in the insert
-- response, so it can be copied into the receiving app's config.
-- =====================================================================
create table if not exists public.lab_webhooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null check (char_length(url) between 10 and 2048),
  secret text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_delivery_at timestamptz,
  last_status text
);
create index if not exists lab_webhooks_user_idx on public.lab_webhooks (user_id, created_at desc);

alter table public.lab_webhooks enable row level security;
drop policy if exists lab_webhooks_select on public.lab_webhooks;
create policy lab_webhooks_select on public.lab_webhooks for select to authenticated
  using (lab_effective_owner(auth.uid()) = user_id);
drop policy if exists lab_webhooks_insert on public.lab_webhooks;
create policy lab_webhooks_insert on public.lab_webhooks for insert to authenticated
  with check (lab_effective_owner(auth.uid()) = user_id);
drop policy if exists lab_webhooks_update on public.lab_webhooks;
create policy lab_webhooks_update on public.lab_webhooks for update to authenticated
  using (lab_effective_owner(auth.uid()) = user_id) with check (lab_effective_owner(auth.uid()) = user_id);
drop policy if exists lab_webhooks_delete on public.lab_webhooks;
create policy lab_webhooks_delete on public.lab_webhooks for delete to authenticated
  using (lab_effective_owner(auth.uid()) = user_id);
revoke all on public.lab_webhooks from anon, authenticated;
grant select, insert, delete on public.lab_webhooks to authenticated;
grant update (active) on public.lab_webhooks to authenticated;   -- pause/resume only; url/secret are immutable after creation (delete + recreate instead)

create or replace function public.lab_webhooks_set_owner()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare owner uuid; cnt int;
begin
  owner := coalesce(public.lab_effective_owner(auth.uid()), auth.uid());
  new.user_id := owner;
  if tg_op = 'INSERT' then
    select count(*) into cnt from public.lab_webhooks where user_id = owner;
    if cnt >= 5 then
      raise exception 'Webhook limit reached (5 per account).';
    end if;
    new.secret := encode(extensions.gen_random_bytes(24), 'hex');
  end if;
  return new;
end $$;
drop trigger if exists lab_webhooks_owner on public.lab_webhooks;
create trigger lab_webhooks_owner before insert on public.lab_webhooks
  for each row execute function public.lab_webhooks_set_owner();
revoke all on function public.lab_webhooks_set_owner() from public, anon, authenticated;

-- Looked up by security-scan (service role) after a scan completes, to
-- find where to deliver the webhook. Never exposed to the anon/authenticated API.
revoke all on public.lab_webhooks from service_role;
grant select, update on public.lab_webhooks to service_role;

-- =====================================================================
-- API-KEY AUTH: looks up a hashed bearer token for the public `api`
-- edge function. Only ever called with the service role.
-- =====================================================================
create or replace function public.lab_api_key_owner(p_hash text)
returns uuid language sql stable security definer set search_path = public as $$
  select user_id from public.lab_api_keys where key_hash = p_hash and not revoked limit 1;
$$;
revoke all on function public.lab_api_key_owner(text) from public, anon, authenticated;
grant execute on function public.lab_api_key_owner(text) to service_role;
