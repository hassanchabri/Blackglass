import { supabase } from '../../lib/supabase';

export async function listSchedules() {
  const { data, error } = await supabase.from('lab_schedules')
    .select('id,url,label,profile,frequency,day_of_week,hour_utc,active,last_run_at,last_status,next_run_at,created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createSchedule(input: {
  url: string; label?: string | null; profile: 'passive' | 'standard' | 'advanced';
  frequency: 'daily' | 'weekly'; day_of_week?: number | null; hour_utc: number; next_run_at: string;
}) {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) throw new Error('Sign in to create a schedule.');
  const { data, error } = await supabase.from('lab_schedules')
    .insert({ ...input, user_id: auth.user.id })
    .select().single();
  if (error) throw error;
  return data;
}

export async function setScheduleActive(id: string, active: boolean) {
  if (active) throw new Error('Schedules cannot be reactivated until secure execution is available.');
  const { data, error } = await supabase.rpc('lab_pause_schedule', { p_id: id });
  if (error) throw error;
  if (!data) throw new Error('Schedule was not found or is already paused.');
}

export async function deleteSchedule(id: string) {
  const { error } = await supabase.from('lab_schedules').delete().eq('id', id);
  if (error) throw error;
}
