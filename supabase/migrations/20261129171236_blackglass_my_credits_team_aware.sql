create or replace function public.my_lab_credits()
returns table(free_scan_used boolean, paid_credits numeric)
language sql stable security definer set search_path = public as $$
  select c.free_scan_used, c.paid_credits
  from public.lab_credits c
  where c.user_id = coalesce(public.lab_effective_owner(auth.uid()), auth.uid());
$$;
revoke all on function public.my_lab_credits() from public, anon;
grant execute on function public.my_lab_credits() to authenticated;
