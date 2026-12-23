import { supabase } from '../../lib/supabase';

export async function listBugBountyPrograms() {
  const { data, error } = await supabase.from('bb_programs')
    .select('id,company_name,program_name,status,summary,eligibility_rules,rules_of_engagement,required_submission_info,reward_info,safe_harbor_statement,contact_email,created_at,updated_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function getProgramScope(programId: string) {
  const { data, error } = await supabase.from('bb_program_scope')
    .select('id,asset_type,asset_value,in_scope,notes')
    .eq('program_id', programId);
  if (error) throw error;
  return data;
}
