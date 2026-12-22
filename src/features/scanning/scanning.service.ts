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
