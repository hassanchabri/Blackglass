import { supabase } from '../../lib/supabase';

export async function runDomainLookup(domain: string) {
  const { data, error } = await supabase.functions.invoke('osint-lookup', {
    body: { domain: domain.trim(), authorized: true },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}
