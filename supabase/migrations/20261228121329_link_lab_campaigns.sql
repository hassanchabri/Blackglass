-- BLACKGLASS Link Lab: owner-managed campaigns and consented visitor submissions.
create table if not exists public.link_lab_campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  page_title text not null check (char_length(page_title) between 1 and 120),
  page_message text not null check (char_length(page_message) between 1 and 1000),
  brand_name text not null default 'BLACKGLASS' check (char_length(brand_name) between 1 and 80),
  accent_color text not null default '#14b8a6' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  consent_notice text not null check (char_length(consent_notice) between 20 and 1500),
  collect_name boolean not null default true,
  collect_email boolean not null default false,
  collect_organization boolean not null default false,
  collect_message boolean not null default false,
  allow_location boolean not null default false,
  status text not null default 'active' check (status in ('active','paused','revoked')),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz,
  max_visits integer check (max_visits is null or max_visits between 1 and 10000),
  visit_count integer not null default 0 check (visit_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists link_lab_campaigns_owner_created_idx on public.link_lab_campaigns(owner_id, created_at desc);
create table if not exists public.link_lab_submissions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.link_lab_campaigns(id) on delete cascade,
  visitor_name text check (visitor_name is null or char_length(visitor_name) <= 120),
  visitor_email text check (visitor_email is null or (char_length(visitor_email) <= 254 and visitor_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  organization text check (organization is null or char_length(organization) <= 120),
  message text check (message is null or char_length(message) <= 2000),
  browser_info jsonb not null default '{}'::jsonb,
  location jsonb,
  consent jsonb not null check (consent @> '{"accepted":true}'::jsonb),
  submitted_at timestamptz not null default now()
);
create index if not exists link_lab_submissions_campaign_time_idx on public.link_lab_submissions(campaign_id, submitted_at desc);
alter table public.link_lab_campaigns enable row level security;
alter table public.link_lab_submissions enable row level security;
drop policy if exists "Owners manage their Link Lab campaigns" on public.link_lab_campaigns;
create policy "Owners manage their Link Lab campaigns" on public.link_lab_campaigns
 for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "Owners read submissions for their campaigns" on public.link_lab_submissions;
create policy "Owners read submissions for their campaigns" on public.link_lab_submissions
 for select to authenticated using (
   exists (select 1 from public.link_lab_campaigns c where c.id = campaign_id and c.owner_id = auth.uid())
 );
revoke all on public.link_lab_campaigns from anon;
revoke all on public.link_lab_submissions from anon;
grant select, insert, update, delete on public.link_lab_campaigns to authenticated;
grant select on public.link_lab_submissions to authenticated;
