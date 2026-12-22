import { supabase } from '../../lib/supabase';

export async function listFindings() {
  const { data, error } = await supabase
    .from('lab_findings')
    .select('id,scan_id,title,category,severity,confidence,affected_endpoint,status,created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function updateFindingStatus(id: string, status: 'new' | 'confirmed' | 'false_positive' | 'fixed') {
  const { data, error } = await supabase.from('lab_findings')
    .update({ status })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}
