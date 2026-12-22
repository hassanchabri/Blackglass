create table if not exists public.lab_branding (
  user_id uuid primary key references auth.users(id) on delete cascade,
  brand_name text check (brand_name is null or char_length(brand_name) <= 80),
  accent_color text check (accent_color is null or accent_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_url text check (logo_url is null or char_length(logo_url) <= 2048),
  updated_at timestamptz not null default now()
);
drop trigger if exists lab_branding_touch on public.lab_branding;
create trigger lab_branding_touch before update on public.lab_branding
  for each row execute function public.touch_updated_at();

alter table public.lab_branding enable row level security;
drop policy if exists lab_branding_select on public.lab_branding;
create policy lab_branding_select on public.lab_branding for select to authenticated
  using (lab_effective_owner(auth.uid()) = user_id);
revoke all on public.lab_branding from anon, authenticated;
grant select on public.lab_branding to authenticated;

-- Writes only through this RPC, which always resolves to the effective
-- owner server-side rather than trusting a client-supplied user_id —
-- same pattern as lab_create_api_key / the team & schedule triggers.
create or replace function public.lab_set_branding(p_brand_name text, p_accent_color text, p_logo_url text)
returns void language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  owner := coalesce(lab_effective_owner(auth.uid()), auth.uid());
  if p_accent_color is not null and p_accent_color !~ '^#[0-9a-fA-F]{6}$' then
    raise exception 'accent_color must be a hex color like #2e6bff';
  end if;
  insert into public.lab_branding (user_id, brand_name, accent_color, logo_url)
  values (owner, nullif(trim(p_brand_name), ''), p_accent_color, nullif(trim(p_logo_url), ''))
  on conflict (user_id) do update set
    brand_name = excluded.brand_name, accent_color = excluded.accent_color, logo_url = excluded.logo_url;
end $$;
revoke all on function public.lab_set_branding(text, text, text) from public, anon;
grant execute on function public.lab_set_branding(text, text, text) to authenticated;
