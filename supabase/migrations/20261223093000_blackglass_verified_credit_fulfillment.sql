ALTER TABLE public.payment_transactions
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Make credit-pack settlement atomic and verify the provider amount/currency
-- before changing transaction status or increasing an account's credit balance.
create or replace function public.fulfill_lab_credit_purchase_verified(
  p_reference text,
  p_amount_kobo integer,
  p_currency text,
  p_channel text default null,
  p_paid_at timestamptz default null,
  p_gateway_response text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.payment_transactions%rowtype;
  v_plan public.plans%rowtype;
  v_credit_amount numeric;
begin
  select * into v_tx
    from public.payment_transactions
   where reference = p_reference
   for update;

  if not found then
    return 'unknown_reference';
  end if;

  select * into v_plan
    from public.plans
   where id = v_tx.plan_id
     and kind = 'lab_credits';

  if not found then
    return 'not_a_credit_pack';
  end if;

  if p_amount_kobo is null
     or p_amount_kobo <> v_tx.amount_kobo
     or upper(coalesce(p_currency, '')) <> upper(v_tx.currency) then
    update public.payment_transactions
       set gateway_response = 'amount_or_currency_mismatch (manual review required)'
     where id = v_tx.id;
    if v_tx.status = 'pending' then
      update public.payment_transactions set status = 'failed' where id = v_tx.id;
    end if;
    return 'amount_mismatch';
  end if;

  if exists (
    select 1 from public.billing_history
     where transaction_id = v_tx.id
  ) then
    return 'already_applied';
  end if;

  if v_tx.status not in ('pending', 'success') then
    return 'not_eligible';
  end if;

  v_credit_amount := coalesce(nullif(v_tx.metadata->>'lab_credit_amount', '')::numeric, v_plan.lab_credit_amount);
  if v_credit_amount is null or v_credit_amount <= 0 then
    return 'invalid_credit_amount';
  end if;

  update public.payment_transactions
     set status = 'success',
         channel = coalesce(p_channel, channel),
         paid_at = coalesce(p_paid_at, paid_at, now()),
         gateway_response = coalesce(p_gateway_response, gateway_response)
   where id = v_tx.id;

  insert into public.lab_credits (user_id, paid_credits)
  values (v_tx.user_id, v_credit_amount)
  on conflict (user_id) do update
    set paid_credits = public.lab_credits.paid_credits + excluded.paid_credits;

  insert into public.billing_history (
    user_id, transaction_id, plan_id, description, amount_kobo,
    currency, period_start, period_end
  )
  values (
    v_tx.user_id, v_tx.id, v_tx.plan_id, coalesce(v_tx.metadata->>'plan_name', v_plan.name),
    v_plan.price_kobo, v_plan.currency, now(), now()
  );

  return 'applied';
end;
$$;

revoke all on function public.fulfill_lab_credit_purchase_verified(text, integer, text, text, timestamptz, text)
  from public, anon, authenticated;
grant execute on function public.fulfill_lab_credit_purchase_verified(text, integer, text, text, timestamptz, text)
  to service_role;

-- Retire the older helper: it accepted no provider amount or currency.
revoke all on function public.fulfill_lab_credit_purchase(text)
  from public, anon, authenticated, service_role;
