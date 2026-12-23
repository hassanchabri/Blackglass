-- Verify subscription payments against the immutable amount/currency snapshot
-- recorded when checkout was initialized, not the current mutable plan price.
create or replace function public.fulfill_payment(
  p_reference text,
  p_amount_kobo integer,
  p_currency text,
  p_channel text,
  p_paid_at timestamptz,
  p_gateway_response text default null,
  p_customer_code text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.payment_transactions%rowtype;
  v_plan public.plans%rowtype;
  v_sub public.subscriptions%rowtype;
  v_start timestamptz;
  v_end timestamptz;
  v_same_plan boolean := false;
  v_billing_interval text;
  v_plan_name text;
begin
  select * into v_tx
    from public.payment_transactions
   where reference = p_reference
   for update;

  if not found then return 'unknown_reference'; end if;
  if v_tx.status = 'success' then return 'already_processed'; end if;
  if v_tx.status <> 'pending' then return 'not_eligible'; end if;

  select * into v_plan
    from public.plans
   where id = v_tx.plan_id
     and kind = 'subscription';

  if not found then return 'not_a_subscription_plan'; end if;

  if p_amount_kobo is null
     or p_amount_kobo <> v_tx.amount_kobo
     or upper(coalesce(p_currency, '')) <> upper(v_tx.currency) then
    update public.payment_transactions
       set status = 'failed',
           gateway_response = 'provider_amount_or_currency_mismatch (manual review required)'
     where id = v_tx.id;
    return 'amount_mismatch';
  end if;

  v_start := coalesce(p_paid_at, now());
  select * into v_sub
    from public.subscriptions
   where user_id = v_tx.user_id
   for update;

  if found then
    v_same_plan := v_sub.plan_id = v_tx.plan_id;
    if v_same_plan and v_sub.status = 'active' and v_sub.current_period_end > now() then
      v_start := v_sub.current_period_end;
    end if;
  end if;

  v_billing_interval := coalesce(v_tx.metadata->>'billing_interval', v_plan.billing_interval);
  v_plan_name := coalesce(v_tx.metadata->>'plan_name', v_plan.name);
  v_end := v_start + case v_billing_interval
    when 'year' then interval '1 year'
    else interval '1 month'
  end;

  update public.payment_transactions
     set status = 'success',
         channel = p_channel,
         paid_at = coalesce(p_paid_at, now()),
         gateway_response = p_gateway_response
   where id = v_tx.id;

  insert into public.subscriptions (
    user_id, plan_id, status, current_period_start, current_period_end,
    cancel_at_period_end, provider_customer_code
  )
  values (
    v_tx.user_id, v_tx.plan_id, 'active', v_start, v_end, false, p_customer_code
  )
  on conflict (user_id) do update set
    plan_id = excluded.plan_id,
    status = 'active',
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    cancel_at_period_end = false,
    provider_customer_code = coalesce(excluded.provider_customer_code, public.subscriptions.provider_customer_code),
    provider_subscription_code = case when v_same_plan then public.subscriptions.provider_subscription_code else null end,
    provider_email_token = case when v_same_plan then public.subscriptions.provider_email_token else null end;

  insert into public.billing_history (
    user_id, transaction_id, plan_id, description, amount_kobo, currency, period_start, period_end
  )
  values (
    v_tx.user_id, v_tx.id, v_tx.plan_id,
    v_plan_name || ' plan, ' || to_char(v_start, 'DD Mon YYYY') || ' to ' || to_char(v_end, 'DD Mon YYYY'),
    v_tx.amount_kobo, v_tx.currency, v_start, v_end
  );

  return 'fulfilled';
end;
$$;

revoke all on function public.fulfill_payment(text, integer, text, text, timestamptz, text, text)
  from public, anon, authenticated;
grant execute on function public.fulfill_payment(text, integer, text, text, timestamptz, text, text)
  to service_role;
