import { supabase } from '../../lib/supabase';

export async function listTeamMembers() {
  const { data, error } = await supabase.rpc('lab_my_team');
  if (error) throw error;
  return data;
}

export async function inviteTeamMember(email: string) {
  const { data, error } = await supabase.rpc('lab_create_invite', { p_email: email.trim().toLowerCase() });
  if (error) throw error;
  return data;
}

export async function acceptTeamInvite(token: string) {
  const { error } = await supabase.rpc('lab_accept_invite', { p_token: token });
  if (error) throw error;
}

export async function removeTeamMember(memberId: string) {
  const { error } = await supabase.rpc('lab_remove_team_member', { p_member: memberId });
  if (error) throw error;
}
