create or replace function public.link_lab_submit_consent(p_campaign_id uuid, p_submission jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_campaign_id uuid;
  v_submission_id uuid;
begin
  update public.link_lab_campaigns
     set visit_count = visit_count + 1, updated_at = now()
   where id = p_campaign_id
     and status = 'active'
     and (expires_at is null or expires_at > now())
     and (max_visits is null or visit_count < max_visits)
   returning id into v_campaign_id;

  if v_campaign_id is null then
    raise exception 'campaign_unavailable' using errcode = 'P0001';
  end if;

  if coalesce((p_submission->'consent'->>'accepted')::boolean, false) is not true then
    raise exception 'explicit_consent_required' using errcode = '22023';
  end if;

  insert into public.link_lab_submissions (
    campaign_id, visitor_name, visitor_email, organization, message,
    browser_info, location, consent
  ) values (
    v_campaign_id,
    nullif(left(coalesce(p_submission->>'visitor_name',''),120),''),
    nullif(left(coalesce(p_submission->>'visitor_email',''),254),''),
    nullif(left(coalesce(p_submission->>'organization',''),120),''),
    nullif(left(coalesce(p_submission->>'message',''),2000),''),
    case when jsonb_typeof(p_submission->'browser_info') = 'object' then p_submission->'browser_info' else '{}'::jsonb end,
    case when coalesce((p_submission->'consent'->>'location')::boolean,false)
      and jsonb_typeof(p_submission->'location') = 'object' then p_submission->'location' else null end,
    p_submission->'consent'
  ) returning id into v_submission_id;

  return v_submission_id;
end;
$$;
revoke all on function public.link_lab_submit_consent(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.link_lab_submit_consent(uuid,jsonb) to service_role;
