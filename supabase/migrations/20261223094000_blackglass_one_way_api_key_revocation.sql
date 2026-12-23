-- API-key revocation is one-way from the browser. A revoked key cannot be
-- reactivated by changing a boolean through the Data API.
create or replace function public.lab_revoke_api_key(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to revoke an API key.';
  end if;

  v_owner := public.lab_effective_owner(auth.uid());

  update public.lab_api_keys
     set revoked = true
   where id = p_id
     and user_id = v_owner
     and revoked = false;

  return found;
end;
$$;

revoke all on function public.lab_revoke_api_key(uuid) from public, anon;
grant execute on function public.lab_revoke_api_key(uuid) to authenticated;

revoke update on public.lab_api_keys from authenticated;
