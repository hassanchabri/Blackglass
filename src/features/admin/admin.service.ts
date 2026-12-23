import { supabase } from '../../lib/supabase';

export type AdminAction = 'list' | 'set_plan' | 'adjust_credits' | 'reset_free_scan' | 'set_banned' | 'verify_email_manually';

export async function runAdminAction<T>(action: AdminAction, payload: Record<string, unknown> = {}) {
  const { data, error } = await supabase.functions.invoke('admin-api', { body: { action, ...payload } });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export async function isCurrentUserAdmin() {
  const { data, error } = await supabase.rpc('am_i_admin');
  if (error) throw error;
  return data === true;
}
