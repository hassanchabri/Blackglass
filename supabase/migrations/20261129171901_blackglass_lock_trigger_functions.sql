revoke all on function public.lab_schedules_set_owner() from public, anon, authenticated;

-- Some deployments created this helper through an optional bootstrap step.
-- Lock it down when present, but do not make fresh installs fail when absent.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;
