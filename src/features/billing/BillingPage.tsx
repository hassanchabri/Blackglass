import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, CreditCard, RefreshCw } from 'lucide-react';
import { changeSubscription, loadBillingHistory, loadPaymentTransactions, loadPlans, startCheckout, verifyCheckout } from './billing.service';
import { supabase } from '../../lib/supabase';

type Plans = Awaited<ReturnType<typeof loadPlans>>;
type History = Awaited<ReturnType<typeof loadBillingHistory>>;
type Transactions = Awaited<ReturnType<typeof loadPaymentTransactions>>;
type Entitlement = { plan_id: string; status: string; current_period_end: string | null; cancel_at_period_end: boolean; is_recurring: boolean };

const money = (minor: number, currency = 'NGN') => new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(minor / 100);

export default function BillingPage() {
  const location = useLocation();
  const [plans, setPlans] = useState<Plans>([]);
  const [history, setHistory] = useState<History>([]);
  const [transactions, setTransactions] = useState<Transactions>([]);
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [p, h, t, e] = await Promise.all([
        loadPlans(), loadBillingHistory(), loadPaymentTransactions(), supabase.rpc('my_entitlement'),
      ]);
      if (e.error) throw e.error;
      setPlans(p); setHistory(h); setTransactions(t); setEntitlement((e.data?.[0] ?? null) as Entitlement | null);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load billing details.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh, refreshKey]);

  const checkPayment = useCallback(async (ref: string) => {
    setBusy('verify'); setError(''); setNotice('');
    try {
      const result = await verifyCheckout(ref);
      if (result?.status === 'pending') {
        setNotice('Paystack has not confirmed this payment yet. Wait a moment, then check again.');
        setReference(ref);
        return;
      }
      if (result?.status === 'success') setNotice('Payment confirmed. Your account details have been refreshed.');
      else if (result?.status === 'abandoned') setNotice('Checkout was abandoned. No paid plan or credit pack was applied.');
      else if (result?.status === 'failed') setNotice('Payment was not completed. No paid plan or credit pack was applied.');
      else setNotice('Payment status received. Review the transaction list below.');
      setReference('');
      window.history.replaceState({}, '', window.location.pathname + '#/workspace/billing');
      setRefreshKey(value => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Payment verification failed. You can retry shortly.');
      setReference(ref);
    } finally { setBusy(''); }
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const hashQuery = new URLSearchParams(location.search);
    const ref = query.get('reference') || query.get('trxref') || hashQuery.get('reference') || hashQuery.get('trxref');
    if (ref) { setReference(ref); void checkPayment(ref); }
  }, [location.search, checkPayment]);

  async function checkout(id: string) {
    setBusy(id); setError(''); setNotice('');
    try {
      const result = await startCheckout(id);
      const checkoutUrl = new URL(result.authorization_url);
      if (checkoutUrl.protocol !== 'https:' || checkoutUrl.hostname !== 'checkout.paystack.com') throw new Error('The payment provider returned an unexpected checkout address.');
      window.location.assign(checkoutUrl.toString());
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to start checkout.'); setBusy(''); }
  }

  async function subscription(action: 'cancel' | 'resume') {
    setBusy(action); setError(''); setNotice('');
    try {
      await changeSubscription(action);
      setNotice(action === 'cancel' ? 'Renewal has been stopped. Access remains active until the current period ends.' : 'Subscription resumed.');
      setRefreshKey(value => value + 1);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to update subscription.'); }
    finally { setBusy(''); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">ACCOUNT</span><h2>Plans and billing</h2></div><span className="muted-label">Secure checkout</span></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {reference && <div className="surface payment-check"><span>Payment reference: <code>{reference}</code></span><button className="secondary-button" disabled={busy === 'verify'} onClick={() => void checkPayment(reference)}><RefreshCw size={14}/>{busy === 'verify' ? 'Checking…' : 'Check payment again'}</button></div>}
      <div className="surface billing-current">
        <div><span className="eyebrow">CURRENT PLAN</span><h3>{loading ? 'Loading…' : entitlement?.plan_id ?? 'Free'}</h3><p>{entitlement?.status ?? '—'}{entitlement?.current_period_end ? ' · Ends ' + new Date(entitlement.current_period_end).toLocaleDateString() : ''}</p></div>
        {entitlement?.is_recurring && !entitlement.cancel_at_period_end && <button className="secondary-button" disabled={!!busy} onClick={() => void subscription('cancel')}>Cancel renewal</button>}
        {entitlement?.cancel_at_period_end && entitlement.is_recurring && <p className="billing-cancel-note">Renewal has been stopped with Paystack. Access remains available until the current period ends; choose a plan again if you want to continue.</p>}
        {entitlement?.cancel_at_period_end && !entitlement.is_recurring && <button className="secondary-button" disabled={!!busy} onClick={() => void subscription('resume')}>Resume plan</button>}
      </div>
      <div className="upgrade-heading">
        <span className="eyebrow">BLACKGLASS MEMBERSHIP</span>
        <h2>Choose the workspace that fits your work.</h2>
        <p>Unlock more room for your security workflow. Compare the available access levels below.</p>
      </div>
      <div className="billing-plan-grid upgrade-plan-grid">
        {plans.map(plan => {
          const isPro = plan.name.trim().toLowerCase() === 'pro';
          const isCurrent = entitlement?.plan_id?.toLowerCase() === plan.id.toLowerCase() || entitlement?.plan_id?.toLowerCase() === plan.name.toLowerCase();
          return <article className={`surface billing-plan upgrade-plan ${plan.highlighted || isPro ? 'upgrade-plan-featured' : ''}`} key={plan.id}>
            {(plan.highlighted || isPro) && <span className="upgrade-recommended">RECOMMENDED</span>}
            <span className="eyebrow">{plan.kind === 'lab_credits' ? 'CREDIT PACK' : 'WORKSPACE PLAN'}</span>
            <h3>{plan.name}</h3>
            <p className="upgrade-tagline">{plan.tagline || 'A focused set of tools for your security workflow.'}</p>
            <div className="upgrade-value">{isPro ? 'Premium access' : plan.kind === 'lab_credits' ? 'Add lab credits' : 'Workspace access'}</div>
            <ul>{(Array.isArray(plan.features) ? plan.features : []).map((feature: unknown, i: number) => <li key={i}><CheckCircle2 size={14} />{String(feature)}</li>)}</ul>
            <button className={isPro ? 'submit-button upgrade-primary' : 'secondary-button upgrade-secondary'} disabled={!!busy || plan.price_kobo <= 0 || isCurrent} onClick={() => void checkout(plan.id)}>
              {isCurrent ? 'Current plan' : busy === plan.id ? 'Preparing upgrade…' : isPro ? 'Upgrade to Pro' : 'Choose plan'}
            </button>
          </article>;
        })}
        {!loading && plans.length === 0 && <p className="activity-empty">No active plans are available.</p>}
      </div>
      <div className="section-heading subheading"><div><span className="eyebrow">PAYMENTS</span><h2>Recent transactions</h2></div></div>
      <div className="surface activity-list">
        {transactions.map(tx => <div className="settings-row" key={tx.id}><span><strong>{money(tx.amount_kobo, tx.currency)}</strong><small>{tx.reference} · {new Date(tx.created_at).toLocaleString()}</small></span><span className={'scan-status status-' + tx.status}>{tx.status}</span></div>)}
        {!loading && !transactions.length && <p className="activity-empty">No transactions recorded.</p>}
      </div>
      <div className="section-heading subheading"><div><span className="eyebrow">INVOICES</span><h2>Billing history</h2></div></div>
      <div className="surface activity-list">
        {history.map(item => <div className="settings-row" key={item.id}><span><strong>{item.description}</strong><small>{new Date(item.created_at).toLocaleDateString()} · {item.plan_id}</small></span><strong>{money(item.amount_kobo, item.currency)}</strong></div>)}
        {!loading && !history.length && <p className="activity-empty">No billing history yet.</p>}
      </div>
    </section>
  );
}
