-- =====================================================================
-- BLACKGLASS: Team / agency accounts
-- One account (the "owner") can invite others as members. Members share
-- the owner's credits, targets, scans, findings and OSINT lookups — one
-- shared pool, like a seat in an agency's account. A user can be an
-- active member of at most one team (keeps "who owns this row" simple).
-- =====================================================================

create table if not exists public.lab_team_members (
  owner_id        uuid not null references auth.users(id) on delete cascade,
  member_user_id  uuid not null references auth.users(id) on delete cascade,
  role            text not null default 'member' check (role in ('member')),
  status          text not null default 'active' check (status in ('active','removed')),
  created_at      timestamptz not null default now(),
  primary key (owner_id, member_user_id)
);
-- a user can only be an active member of ONE team at a time
create unique index if not exists lab_team_members_one_active_team
  on public.lab_team_members (member_user_id) where (status = 'active');

create table if not exists public.lab_team_invites (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  email       text not null,
  token       uuid not null default gen_random_uuid(),
  status      text not null default 'pending' check (status in ('pending','accepted','revoked')),
  created_at  timestamptz not null default now(),
  accepted_by uuid references auth.users(id)
);
create index if not exists lab_team_invites_token_idx on public.lab_team_invites (token);

alter table public.lab_team_members enable row level security;
alter table public.lab_team_invites enable row level security;

drop policy if exists lab_team_members_select on public.lab_team_members;
create policy lab_team_members_select on public.lab_team_members for select to authenticated
  using (owner_id = (select auth.uid()) or member_user_id = (select auth.uid()));

drop policy if exists lab_team_invites_select on public.lab_team_invites;
create policy lab_team_invites_select on public.lab_team_invites for select to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.lab_team_members, public.lab_team_invites from anon, authenticated;
grant select on public.lab_team_members, public.lab_team_invites to authenticated;

-- Resolves "whose pool of credits/targets/scans does this user act under" —
-- their own, unless they're an active member of someone else's team.
create or replace function public.lab_effective_owner(p_user uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select owner_id from public.lab_team_members where member_user_id = p_user and status = 'active' limit 1),
    p_user
  );
$$;
revoke all on function public.lab_effective_owner(uuid) from public, anon;
grant execute on function public.lab_effective_owner(uuid) to authenticated, service_role;

-- RPC: list my team (works whether I'm the owner or a member) — used by the UI.
create or replace function public.lab_my_team()
returns table(member_user_id uuid, email text, role text, is_owner boolean, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.member_user_id, u.email, m.role, false, m.created_at
  from public.lab_team_members m join auth.users u on u.id = m.member_user_id
  where m.owner_id = public.lab_effective_owner(auth.uid()) and m.status = 'active'
  union all
  select o.id, o.email, 'owner', true, (select min(created_at) from public.lab_team_members where owner_id = o.id)
  from auth.users o where o.id = public.lab_effective_owner(auth.uid());
$$;
revoke all on function public.lab_my_team() from public, anon;
grant execute on function public.lab_my_team() to authenticated;

-- RPC: owner creates an invite link (returns the token to share manually —
-- no transactional email sender is wired up, so the owner copies the link).
create or replace function public.lab_create_invite(p_email text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_token uuid;
begin
  if public.lab_effective_owner(auth.uid()) != auth.uid() then
    raise exception 'Only the team owner can invite members.';
  end if;
  insert into public.lab_team_invites (owner_id, email) values (auth.uid(), lower(trim(p_email)))
  returning token into v_token;
  return v_token;
end;
$$;
revoke all on function public.lab_create_invite(text) from public, anon;
grant execute on function public.lab_create_invite(text) to authenticated;

-- RPC: the invited user accepts, using the token from the link they were sent.
create or replace function public.lab_accept_invite(p_token uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_invite record;
begin
  select * into v_invite from public.lab_team_invites where token = p_token and status = 'pending';
  if not found then raise exception 'That invite link is invalid or has already been used.'; end if;
  if public.lab_effective_owner(auth.uid()) != auth.uid() then
    raise exception 'You already belong to a team. Leave it before joining another.';
  end if;
  if v_invite.owner_id = auth.uid() then raise exception 'You cannot join your own team.'; end if;
  insert into public.lab_team_members (owner_id, member_user_id) values (v_invite.owner_id, auth.uid())
  on conflict (owner_id, member_user_id) do update set status = 'active';
  update public.lab_team_invites set status = 'accepted', accepted_by = auth.uid() where id = v_invite.id;
end;
$$;
revoke all on function public.lab_accept_invite(uuid) from public, anon;
grant execute on function public.lab_accept_invite(uuid) to authenticated;

-- RPC: owner removes a member (or a member leaves themselves).
create or replace function public.lab_remove_team_member(p_member uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() != p_member and public.lab_effective_owner(auth.uid()) != auth.uid() then
    raise exception 'Only the team owner can remove other members.';
  end if;
  update public.lab_team_members set status = 'removed'
  where member_user_id = p_member and status = 'active'
    and (owner_id = auth.uid() or member_user_id = auth.uid());
end;
$$;
revoke all on function public.lab_remove_team_member(uuid) from public, anon;
grant execute on function public.lab_remove_team_member(uuid) to authenticated;

-- ---- Extend RLS on existing lab_* tables so a member can see the shared pool ----

drop policy if exists lab_credits_select_own on public.lab_credits;
create policy lab_credits_select_own on public.lab_credits for select to authenticated
  using (user_id = public.lab_effective_owner(auth.uid()));

drop policy if exists lab_targets_select_own on public.lab_targets;
create policy lab_targets_select_own on public.lab_targets for select to authenticated
  using (user_id = public.lab_effective_owner(auth.uid()));

drop policy if exists lab_scans_select_own on public.lab_scans;
create policy lab_scans_select_own on public.lab_scans for select to authenticated
  using (user_id = public.lab_effective_owner(auth.uid()));

drop policy if exists lab_findings_select_own on public.lab_findings;
create policy lab_findings_select_own on public.lab_findings for select to authenticated
  using (user_id = public.lab_effective_owner(auth.uid()));

drop policy if exists lab_findings_update_own on public.lab_findings;
create policy lab_findings_update_own on public.lab_findings for update to authenticated
  using (user_id = public.lab_effective_owner(auth.uid()))
  with check (user_id = public.lab_effective_owner(auth.uid()));

drop policy if exists lab_osint_lookups_select_own on public.lab_osint_lookups;
create policy lab_osint_lookups_select_own on public.lab_osint_lookups for select to authenticated
  using (user_id = public.lab_effective_owner(auth.uid()));
