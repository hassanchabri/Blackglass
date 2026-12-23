-- Keep schedule configuration readable/deletable, but prevent clients from
-- creating or reactivating jobs while the secure runner is not deployed.
revoke insert, update on public.lab_schedules from authenticated;

create or replace function public.lab_pause_schedule(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to update schedules.';
  end if;

  v_owner := public.lab_effective_owner(auth.uid());

  update public.lab_schedules
     set active = false
   where id = p_id
     and user_id = v_owner
     and active = true;

  return found;
end;
$$;

revoke all on function public.lab_pause_schedule(uuid) from public, anon;
grant execute on function public.lab_pause_schedule(uuid) to authenticated;
