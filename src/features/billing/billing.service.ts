import { supabase } from '../../lib/supabase';

export async function loadPlans() {
  const { data, error } = await supabase.from('plans')
    .select('id,name,tagline,price_kobo,currency,billing_interval,features,limits,tier,highlighted,kind,lab_credit_amount')
    .eq('active', true)
    .order('tier');
  if (error) throw error;
  return data;
}

export async function loadBillingHistory() {
  const { data, error } = await supabase.from('billing_history')
    .select('id,plan_id,description,amount_kobo,currency,period_start,period_end,created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function loadPaymentTransactions() {
  const { data, error } = await supabase.from('payment_transactions')
    .select('id,plan_id,reference,amount_kobo,currency,status,channel,paid_at,created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function startCheckout(planId: string) {
  const { data, error } = await supabase.functions.invoke('paystack-initialize', {
    body: { plan_id: planId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data as { authorization_url: string; reference: string };
}

export async function verifyCheckout(reference: string) {
  const { data, error } = await supabase.functions.invoke('paystack-verify', { body: { reference } });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function changeSubscription(action: 'cancel' | 'resume') {
  const { data, error } = await supabase.functions.invoke('paystack-cancel', { body: { action } });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}
