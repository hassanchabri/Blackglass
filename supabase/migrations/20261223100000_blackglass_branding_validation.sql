-- Validate tenant branding values before storing them for browser rendering.
create or replace function public.lab_set_branding(
  p_brand_name text,
  p_accent_color text,
  p_logo_url text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to update workspace branding.';
  end if;

  if p_brand_name is not null and length(trim(p_brand_name)) > 80 then
    raise exception 'Workspace name must be 80 characters or fewer.';
  end if;

  if p_accent_color is not null and p_accent_color !~ '^#[0-9a-fA-F]{6}$' then
    raise exception 'Accent colour must be a six-digit hex value.';
  end if;

  if p_logo_url is not null and (
    length(trim(p_logo_url)) > 2048
    or trim(p_logo_url) !~ '^https://[^[:space:]]+$'
  ) then
    raise exception 'Logo URL must be a valid HTTPS URL.';
  end if;

  v_owner := public.lab_effective_owner(auth.uid());

  insert into public.lab_branding (user_id, brand_name, accent_color, logo_url)
  values (v_owner, nullif(trim(p_brand_name), ''), p_accent_color, nullif(trim(p_logo_url), ''))
  on conflict (user_id) do update set
    brand_name = excluded.brand_name,
    accent_color = excluded.accent_color,
    logo_url = excluded.logo_url;
end;
$$;

revoke all on function public.lab_set_branding(text, text, text) from public, anon;
grant execute on function public.lab_set_branding(text, text, text) to authenticated;
