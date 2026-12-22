import { supabase } from '../../lib/supabase';

export async function listPayloadEntries() {
  const { data, error } = await supabase.rpc('payload_library_list');
  if (error) throw error;
  return data;
}

export async function getPayloadEntry(id: string) {
  const { data, error } = await supabase.rpc('payload_library_get', { p_id: id });
  if (error) throw error;
  return data?.[0] ?? null;
}
