create or replace function public.user_has_plan(min_plan text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null;
$$;

drop function if exists public.lab_can_scan(uuid);
create function public.lab_can_scan(p_user uuid)
returns table(allowed boolean, reason text, free_scan_used boolean, paid_credits numeric, retry_after_seconds integer)
language sql stable security definer set search_path = public as $$
  select
    coalesce(extract(epoch from (now() - lastscan.started_at)) >= 60, true) as allowed,
    'free_during_beta' as reason,
    coalesce(c.free_scan_used, false) as free_scan_used,
    coalesce(c.paid_credits, 0) as paid_credits,
    greatest(0, 60 - coalesce(extract(epoch from (now() - lastscan.started_at))::integer, 60)) as retry_after_seconds
  from (select p_user as uid) u
  left join public.lab_credits c on c.user_id = u.uid
  left join lateral (select started_at from public.lab_scans where user_id = u.uid order by started_at desc limit 1) lastscan on true;
$$;
revoke all on function public.lab_can_scan(uuid) from public, anon, authenticated;
grant execute on function public.lab_can_scan(uuid) to service_role;

create or replace function public.bill_scan(p_scan_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare s public.lab_scans; total numeric(8,2);
begin
  select * into s from public.lab_scans where id = p_scan_id for update;
  if not found then return 'unknown_scan'; end if;
  if s.credits_charged is not null then return 'already_billed'; end if;

  select coalesce(sum(credit_cost), 0) into total from public.lab_findings where scan_id = p_scan_id;
  update public.lab_scans set credits_charged = total where id = p_scan_id;

  return 'free_during_beta';
end $$;
