import { supabase } from '../../lib/supabase';

export type ScanRequest = {
  url: string;
  profile: 'passive' | 'standard' | 'advanced';
  label?: string | null;
  authorized: true;
};

export async function requestSecurityScan(request: ScanRequest) {
  const { data, error } = await supabase.functions.invoke('security-scan', { body: request });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function listScans() {
  const { data, error } = await supabase
    .from('lab_scans')
    .select('id,target_id,profile,status,started_at,finished_at,credits_charged,seconds_used')
    .order('started_at', { ascending: false });
  if (error) throw error;
  return data;
}


export async function listScanHistory() {
  const { data, error } = await supabase
    .from('lab_scans')
    .select('id,status,profile,started_at,finished_at,seconds_used,credits_charged,lab_targets(url,label)')
    .order('started_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data;
}

export async function getScanReport(scanId: string) {
  const [scanResult, findingsResult] = await Promise.all([
    supabase.from('lab_scans')
      .select('id,status,profile,started_at,finished_at,seconds_used,credits_charged,error,checks_run,lab_targets(url,label)')
      .eq('id', scanId).maybeSingle(),
    supabase.from('lab_findings')
      .select('id,title,category,severity,confidence,affected_endpoint,evidence,technical_explanation,potential_impact,verification_steps,remediation,owasp_reference,status,created_at')
      .eq('scan_id', scanId)
      .order('created_at', { ascending: true }),
  ]);
  if (scanResult.error) throw scanResult.error;
  if (findingsResult.error) throw findingsResult.error;
  if (!scanResult.data) throw new Error('Assessment report not found.');
  return { scan: scanResult.data, findings: findingsResult.data ?? [] };
}
