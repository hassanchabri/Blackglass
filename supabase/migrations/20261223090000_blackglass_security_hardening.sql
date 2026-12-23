-- BLACKGLASS security hardening for the React migration.
-- This migration is for the new deployment only. Review and apply it through
-- the normal migration process after staging validation; it is not applied here.

-- A signed-in user may resolve their own effective team owner, never an
-- arbitrary user's team membership. Service-role backend calls remain allowed.
create or replace function public.lab_effective_owner(p_user uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and p_user is distinct from auth.uid() then
    raise exception 'You may only resolve your own account owner.';
  end if;

  return coalesce(
    (select m.owner_id
       from public.lab_team_members m
      where m.member_user_id = p_user
        and m.status = 'active'
      limit 1),
    p_user
  );
end;
$$;

revoke all on function public.lab_effective_owner(uuid) from public, anon;
grant execute on function public.lab_effective_owner(uuid) to authenticated, service_role;

-- Invitation tokens are bearer credentials. Bind acceptance to the invited
-- address, lock the invite row, and expire unused invitations after seven days.
create or replace function public.lab_accept_invite(p_token uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite public.lab_team_invites%rowtype;
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'Sign in with the invited account before accepting this invitation.';
  end if;

  select lower(u.email) into v_email
    from auth.users u
   where u.id = auth.uid();

  if v_email is null then
    raise exception 'Unable to verify the signed-in account email.';
  end if;

  select * into v_invite
    from public.lab_team_invites
   where token = p_token
     and status = 'pending'
     and created_at >= now() - interval '7 days'
   for update;

  if not found then
    raise exception 'This invitation is invalid, expired, or already used.';
  end if;

  if lower(v_invite.email) <> v_email then
    raise exception 'This invitation was issued to a different email address.';
  end if;

  if public.lab_effective_owner(auth.uid()) <> auth.uid() then
    raise exception 'You already belong to a team. Leave it before joining another.';
  end if;

  if v_invite.owner_id = auth.uid() then
    raise exception 'You cannot join your own team.';
  end if;

  insert into public.lab_team_members (owner_id, member_user_id)
  values (v_invite.owner_id, auth.uid())
  on conflict (owner_id, member_user_id)
  do update set status = 'active';

  update public.lab_team_invites
     set status = 'accepted', accepted_by = auth.uid()
   where id = v_invite.id;
end;
$$;

revoke all on function public.lab_accept_invite(uuid) from public, anon;
grant execute on function public.lab_accept_invite(uuid) to authenticated;

-- Validate invitation addresses and avoid duplicate pending invitations.
create or replace function public.lab_create_invite(p_email text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_token uuid;
begin
  if auth.uid() is null or public.lab_effective_owner(auth.uid()) <> auth.uid() then
    raise exception 'Only the team owner can invite members.';
  end if;

  if length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address.';
  end if;

  if exists (select 1 from auth.users u where u.id = auth.uid() and lower(u.email) = v_email) then
    raise exception 'You cannot invite your own email address.';
  end if;

  if exists (
    select 1 from public.lab_team_invites i
     where i.owner_id = auth.uid()
       and i.email = v_email
       and i.status = 'pending'
       and i.created_at >= now() - interval '7 days'
  ) then
    raise exception 'A pending invitation already exists for this email address.';
  end if;

  if (select count(*) from public.lab_team_invites i
       where i.owner_id = auth.uid()
         and i.status = 'pending'
         and i.created_at >= now() - interval '7 days') >= 20 then
    raise exception 'Invitation limit reached. Try again later.';
  end if;

  insert into public.lab_team_invites (owner_id, email)
  values (auth.uid(), v_email)
  returning token into v_token;

  return v_token;
end;
$$;

revoke all on function public.lab_create_invite(text) from public, anon;
grant execute on function public.lab_create_invite(text) to authenticated;

-- Keep signing secrets and API-key hashes out of normal browser-readable
-- SELECT results. Backend delivery and key verification use service_role.
revoke select on public.lab_webhooks from authenticated;
grant select (id, user_id, url, active, created_at, last_delivery_at, last_status)
  on public.lab_webhooks to authenticated;
revoke insert on public.lab_webhooks from authenticated;
revoke update on public.lab_webhooks from authenticated;
grant update (active) on public.lab_webhooks to authenticated;

revoke select on public.lab_api_keys from authenticated;
grant select (id, user_id, name, key_prefix, revoked, created_at, last_used_at)
  on public.lab_api_keys to authenticated;
revoke insert on public.lab_api_keys from authenticated;
revoke update on public.lab_api_keys from authenticated;
grant update (revoked) on public.lab_api_keys to authenticated;

-- This is a security-invoker view. Only signed-in users should query it;
-- base-table RLS continues to scope its rows.
revoke all on public.lab_scan_scores from anon, authenticated;
grant select on public.lab_scan_scores to authenticated;

-- Preserve existing schedules but mark them inactive until safe egress is available.
update public.lab_schedules set active = false where active = true;

-- Scheduled scans must remain paused until the scanner has a network egress
-- proxy that pins DNS resolution to the connected IP and closes rebinding.
do $$
declare
  v_job bigint;
begin
  select jobid into v_job
    from cron.job
   where jobname = 'blackglass-scheduled-scans'
   limit 1;
  if v_job is not null then
    perform cron.unschedule(v_job);
  end if;
end;
$$;
