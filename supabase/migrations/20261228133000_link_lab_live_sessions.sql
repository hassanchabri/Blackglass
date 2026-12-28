create table if not exists public.link_lab_live_sessions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.link_lab_campaigns(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  room_key text not null,
  status text not null default 'waiting' check (status in ('waiting','active','ended','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 minutes')
);

create index if not exists link_lab_live_sessions_owner_idx
  on public.link_lab_live_sessions(owner_id, status, created_at desc);
create index if not exists link_lab_live_sessions_expiry_idx
  on public.link_lab_live_sessions(expires_at);

alter table public.link_lab_live_sessions enable row level security;
revoke all on public.link_lab_live_sessions from anon, authenticated;
grant all on public.link_lab_live_sessions to service_role;

comment on table public.link_lab_live_sessions is
  'Short-lived WebRTC signaling rendezvous only. No audio/video media is stored. Access is mediated by the link-lab Edge Function.';
