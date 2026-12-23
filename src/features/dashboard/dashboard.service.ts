import { supabase } from '../../lib/supabase';

export async function getDashboardOverview() {
  const [credits, scans, findings, entitlement] = await Promise.all([
    supabase.rpc('my_lab_credits'),
    supabase.from('lab_scans').select('id,status,started_at,finished_at').order('started_at', { ascending: false }).limit(6),
    supabase.from('lab_findings').select('id,severity,status,created_at').order('created_at', { ascending: false }).limit(6),
    supabase.rpc('my_entitlement'),
  ]);

  const failed = [credits.error, scans.error, findings.error, entitlement.error].find(Boolean);
  if (failed) throw failed;

  return {
    credits: credits.data?.[0] ?? null,
    recentScans: scans.data ?? [],
    recentFindings: findings.data ?? [],
    entitlement: entitlement.data?.[0] ?? null,
  };
}
