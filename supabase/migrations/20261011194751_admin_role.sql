alter table public.profiles add column if not exists is_admin boolean not null default false;

create or replace function public.am_i_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
revoke all on function public.am_i_admin() from public, anon;
grant execute on function public.am_i_admin() to authenticated;

-- Grant the initial administrator role only after verifying the operator identity.
