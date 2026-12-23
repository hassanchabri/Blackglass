-- Per-scan security grade, derived from finding severities.
-- security_invoker means this view enforces the RLS of the underlying
-- lab_scans / lab_findings tables for whoever queries it — no new
-- exposure beyond what those tables already allow.
create or replace view public.lab_scan_scores
with (security_invoker = true) as
select
  s.id as scan_id,
  s.user_id,
  count(f.id) filter (where f.severity = 'critical') as critical_count,
  count(f.id) filter (where f.severity = 'high') as high_count,
  count(f.id) filter (where f.severity = 'medium') as medium_count,
  count(f.id) filter (where f.severity = 'low') as low_count,
  greatest(0, 100 - coalesce(sum(case f.severity
    when 'critical' then 25
    when 'high' then 15
    when 'medium' then 8
    when 'low' then 3
    else 0 end), 0))::int as score
from public.lab_scans s
left join public.lab_findings f on f.scan_id = s.id
group by s.id, s.user_id;

grant select on public.lab_scan_scores to authenticated;
