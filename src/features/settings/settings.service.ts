import { supabase } from '../../lib/supabase';

export async function loadBranding() {
  const { data, error } = await supabase.from('lab_branding')
    .select('brand_name,accent_color,logo_url,updated_at').maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveBranding(input: { brand_name: string; accent_color: string; logo_url: string }) {
  const { error } = await supabase.rpc('lab_set_branding', {
    p_brand_name: input.brand_name,
    p_accent_color: input.accent_color,
    p_logo_url: input.logo_url,
  });
  if (error) throw error;
}

export async function listApiKeys() {
  const { data, error } = await supabase.from('lab_api_keys')
    .select('id,name,key_prefix,created_at,last_used_at,revoked')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createApiKey(name: string) {
  const { data, error } = await supabase.rpc('lab_create_api_key', { p_name: name.trim() });
  if (error) throw error;
  return data;
}

export async function revokeApiKey(id: string) {
  const { error } = await supabase.from('lab_api_keys').update({ revoked: true }).eq('id', id);
  if (error) throw error;
}

export async function listWebhooks() {
  const { data, error } = await supabase.from('lab_webhooks')
    .select('id,url,active,created_at,last_delivery_at,last_status')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function addWebhook(url: string) {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) throw new Error('Sign in to add a webhook.');
  const { data, error } = await supabase.from('lab_webhooks')
    .insert({ user_id: auth.user.id, url, active: true })
    .select('id,url,active,created_at,last_delivery_at,last_status').single();
  if (error) throw error;
  return data;
}

export async function setWebhookActive(id: string, active: boolean) {
  const { error } = await supabase.from('lab_webhooks').update({ active }).eq('id', id);
  if (error) throw error;
}

export async function deleteWebhook(id: string) {
  const { error } = await supabase.from('lab_webhooks').delete().eq('id', id);
  if (error) throw error;
}
