import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, CreditCard, RefreshCw } from 'lucide-react';
import { changeSubscription, loadBillingHistory, loadPaymentTransactions, loadPlans, startCheckout, verifyCheckout } from './billing.service';
import { supabase } from '../../lib/supabase';

type Plans = Awaited<ReturnType<typeof loadPlans>>;
type History = Awaited<ReturnType<typeof loadBillingHistory>>;
type Transactions = Awaited<ReturnType<typeof loadPaymentTransactions>>;
type Entitlement = { plan_id: string; status: string; current_period_end: string | null; cancel_at_period_end: boolean; is_recurring: boolean };

const naira = (kobo: number, currency = 'NGN') => new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(kobo / 100);

export default function BillingPage() {
  const location = useLocation();
  const [plans, setPlans] = useState<Plans>([]);
  const [history, setHistory] = useState<History>([]);
  const [transactions, setTransactions] = useState<Transactions>([]);
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [p, h, t, e] = await Promise.all([
          loadPlans(), loadBillingHistory(), loadPaymentTransactions(), supabase.rpc('my_entitlement'),
        ]);
        if (e.error) throw e.error;
        if (!active) return;
        setPlans(p); setHistory(h); setTransactions(t); setEntitlement((e.data?.[0] ?? null) as Entitlement | null);
      } catch (reason) { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load billing details.'); }
      finally { if (active) setLoading(false); }
    }
    void load();
    const query = new URLSearchParams(window.location.search);
    const hashQuery = new URLSearchParams(location.search);
    const reference = query.get('reference') || query.get('trxref') || hashQuery.get('reference') || hashQuery.get('trxref');
    if (reference) {
      setBusy('verify'); setNotice('Verifying payment with the payment provider…');
      verifyCheckout(reference).then(() => { if (active) { setNotice('Payment verification completed. Refresh the page to see the updated plan.'); window.history.replaceState({}, '', window.location.pathname + '#/workspace/billing'); void load(); } })
        .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Payment verification failed.'); })
        .finally(() => { if (active) setBusy(''); });
    }
    return () => { active = false; };
  }, [location.search]);

  async function checkout(id: string) {
    setBusy(id); setError(''); setNotice('');
    try { const result = await startCheckout(id); window.location.assign(result.authorization_url); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to start checkout.'); setBusy(''); }
  }

  async function subscription(action: 'cancel' | 'resume') {
    setBusy(action); setError(''); setNotice('');
    try { await changeSubscription(action); setNotice(action === 'cancel' ? 'Cancellation scheduled. Your access remains active until the current period ends.' : 'Subscription resumed.'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to update subscription.'); }
    finally { setBusy(''); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">ACCOUNT</span><h2>Plans and billing</h2></div><span className="muted-label">Secure checkout</span></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      <div className="surface billing-current">
        <div><span className="eyebrow">CURRENT PLAN</span><h3>{loading ? 'Loading…' : entitlement?.plan_id ?? 'Free'}</h3><p>{entitlement?.status ?? '—'}{entitlement?.current_period_end ? ' · Renews/ends ' + new Date(entitlement.current_period_end).toLocaleDateString() : ''}</p></div>
        {entitlement?.is_recurring && !entitlement.cancel_at_period_end && <button className="secondary-button" disabled={!!busy} onClick={() => void subscription('cancel')}>Cancel renewal</button>}
        {entitlement?.cancel_at_period_end && entitlement.is_recurring && <p className="billing-cancel-note">Renewal has been stopped with Paystack. Access remains available until the current period ends; choose a plan again if you want to continue.</p>}
        {entitlement?.cancel_at_period_end && !entitlement.is_recurring && <button className="secondary-button" disabled={!!busy} onClick={() => void subscription('resume')}>Resume plan</button>}
      </div>
      <div className="section-heading subheading"><div><span className="eyebrow">AVAILABLE</span><h2>Choose a plan or credit pack</h2></div></div>
      <div className="billing-plan-grid">
        {plans.map(plan => <article className="surface billing-plan" key={plan.id}>
          <span className="eyebrow">{plan.kind === 'lab_credits' ? 'CREDIT PACK' : 'SUBSCRIPTION'}</span><h3>{plan.name}</h3><strong>{naira(plan.price_kobo, plan.currency)}</strong><p>{plan.tagline}</p>
          <ul>{(Array.isArray(plan.features) ? plan.features : []).map((feature: unknown, i: number) => <li key={i}><CheckCircle2 size={13} />{String(feature)}</li>)}</ul>
          <button className="submit-button" disabled={!!busy || plan.price_kobo <= 0} onClick={() => void checkout(plan.id)}>{busy === plan.id ? 'Opening checkout…' : 'Continue to checkout'}</button>
        </article>)}
        {!loading && plans.length === 0 && <p className="activity-empty">No active plans are available.</p>}
      </div>
      <div className="section-heading subheading"><div><span className="eyebrow">PAYMENTS</span><h2>Recent transactions</h2></div></div>
      <div className="surface activity-list">
        {transactions.map(tx => <div className="settings-row" key={tx.id}><span><strong>{naira(tx.amount_kobo, tx.currency)}</strong><small>{tx.reference} · {new Date(tx.created_at).toLocaleString()}</small></span><span className={'scan-status status-' + tx.status}>{tx.status}</span></div>)}
        {!loading && !transactions.length && <p className="activity-empty">No transactions recorded.</p>}
      </div>
      <div className="section-heading subheading"><div><span className="eyebrow">INVOICES</span><h2>Billing history</h2></div></div>
      <div className="surface activity-list">
        {history.map(item => <div className="settings-row" key={item.id}><span><strong>{item.description}</strong><small>{new Date(item.created_at).toLocaleDateString()} · {item.plan_id}</small></span><strong>{naira(item.amount_kobo, item.currency)}</strong></div>)}
        {!loading && !history.length && <p className="activity-empty">No billing history yet.</p>}
      </div>
    </section>
  );
}
