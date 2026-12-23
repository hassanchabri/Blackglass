-- Atomic per-account rate limit for passive OSINT lookups.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.request_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  next_allowed_at timestamptz not null,
  primary key (user_id, action)
);
revoke all on private.request_limits from public, anon, authenticated, service_role;
grant select, insert, update, delete on private.request_limits to service_role;

create or replace function public.lab_reserve_osint_lookup(p_user uuid)
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_reserved uuid;
  v_next timestamptz;
begin
  if p_user is null then
    return query select false, 8;
    return;
  end if;

  insert into private.request_limits (user_id, action, next_allowed_at)
  values (p_user, 'osint_lookup', now() + interval '8 seconds')
  on conflict (user_id, action)
  do update set next_allowed_at = excluded.next_allowed_at
  where private.request_limits.next_allowed_at <= now()
  returning user_id into v_reserved;

  if v_reserved is not null then
    return query select true, 0;
    return;
  end if;

  select next_allowed_at into v_next
    from private.request_limits
   where user_id = p_user and action = 'osint_lookup';

  return query select false, greatest(1, ceil(extract(epoch from (v_next - now())))::integer);
end;
$$;

revoke all on function public.lab_reserve_osint_lookup(uuid) from public, anon, authenticated;
grant execute on function public.lab_reserve_osint_lookup(uuid) to service_role;


-- Shared public API request throttle: at most one request per account per second.
create or replace function public.lab_reserve_api_request(p_user uuid)
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_reserved uuid;
  v_next timestamptz;
begin
  if p_user is null then
    return query select false, 1;
    return;
  end if;

  insert into private.request_limits (user_id, action, next_allowed_at)
  values (p_user, 'public_api', now() + interval '1 second')
  on conflict (user_id, action)
  do update set next_allowed_at = excluded.next_allowed_at
  where private.request_limits.next_allowed_at <= now()
  returning user_id into v_reserved;

  if v_reserved is not null then
    return query select true, 0;
    return;
  end if;

  select next_allowed_at into v_next
    from private.request_limits
   where user_id = p_user and action = 'public_api';

  return query select false, greatest(1, ceil(extract(epoch from (v_next - now())))::integer);
end;
$$;

revoke all on function public.lab_reserve_api_request(uuid) from public, anon, authenticated;
grant execute on function public.lab_reserve_api_request(uuid) to service_role;


create or replace function public.lab_reserve_payment_verify(p_user uuid)
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_reserved uuid;
  v_next timestamptz;
begin
  if p_user is null then
    return query select false, 3;
    return;
  end if;

  insert into private.request_limits (user_id, action, next_allowed_at)
  values (p_user, 'payment_verify', now() + interval '3 seconds')
  on conflict (user_id, action)
  do update set next_allowed_at = excluded.next_allowed_at
  where private.request_limits.next_allowed_at <= now()
  returning user_id into v_reserved;

  if v_reserved is not null then
    return query select true, 0;
    return;
  end if;

  select next_allowed_at into v_next
    from private.request_limits
   where user_id = p_user and action = 'payment_verify';

  return query select false, greatest(1, ceil(extract(epoch from (v_next - now())))::integer);
end;
$$;

revoke all on function public.lab_reserve_payment_verify(uuid) from public, anon, authenticated;
grant execute on function public.lab_reserve_payment_verify(uuid) to service_role;
