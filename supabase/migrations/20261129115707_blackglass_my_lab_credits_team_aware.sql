-- A team member has no lab_credits row of their own that matters; their balance
-- IS the owner's shared pool. Resolve through lab_effective_owner so a member's
-- own dashboard shows the real, shared balance instead of a stale/empty one.
create or replace function public.my_lab_credits()
returns table(free_scan_used boolean, paid_credits numeric)
language sql stable security definer set search_path = public as $$
  select c.free_scan_used, c.paid_credits
  from public.lab_credits c
  where c.user_id = coalesce((select public.lab_effective_owner(auth.uid())), auth.uid());
$$;
revoke all on function public.my_lab_credits() from public, anon;
grant execute on function public.my_lab_credits() to authenticated;
