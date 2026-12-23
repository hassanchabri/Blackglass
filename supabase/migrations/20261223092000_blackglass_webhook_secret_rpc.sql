-- Create webhook endpoints through a narrow RPC. The signing secret is
-- returned once to the authenticated owner and is never selectable through
-- the browser Data API after creation.
create or replace function public.lab_create_webhook(p_url text)
returns table(id uuid, url text, secret text, active boolean, created_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_row public.lab_webhooks%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in to create a webhook.';
  end if;

  if p_url is null or length(p_url) > 2048 or p_url !~ '^https://[^[:space:]]+$' then
    raise exception 'Enter a valid HTTPS webhook URL.';
  end if;

  v_owner := public.lab_effective_owner(auth.uid());

  insert into public.lab_webhooks (user_id, url, active)
  values (v_owner, trim(p_url), true)
  returning * into v_row;

  return query select v_row.id, v_row.url, v_row.secret, v_row.active, v_row.created_at;
end;
$$;

revoke all on function public.lab_create_webhook(text) from public, anon;
grant execute on function public.lab_create_webhook(text) to authenticated;
