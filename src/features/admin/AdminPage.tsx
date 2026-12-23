import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { isCurrentUserAdmin, runAdminAction } from './admin.service';

type UserRow = { id: string; email: string; full_name: string | null; email_confirmed_at: string | null; banned: boolean; plan_id: string; period_end: string | null; free_scan_used: boolean; paid_credits: number; scan_count: number };

export default function AdminPage() {
  const [allowed, setAllowed] = useState(false);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const admin = await isCurrentUserAdmin();
      setAllowed(admin);
      if (!admin) return;
      const result = await runAdminAction<{ users: UserRow[] }>('list');
      setUsers(result.users ?? []);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load administration data.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function action(id: string, type: 'set_plan' | 'adjust_credits' | 'reset_free_scan' | 'set_banned' | 'verify_email_manually', payload: Record<string, unknown> = {}) {
    setBusy(id); setError(''); setNotice('');
    try {
      await runAdminAction(type, { user_id: id, ...payload });
      setNotice('Account updated.');
      await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Administrative action failed.'); }
    finally { setBusy(''); }
  }

  const visible = users.filter(user => (user.email + ' ' + (user.full_name ?? '')).toLowerCase().includes(query.toLowerCase()));

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">RESTRICTED</span><h2>Administration</h2></div><button className="secondary-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14} /> Refresh</button></div>
      {!allowed && !loading && <div className="surface empty-state"><ShieldCheck size={24} /><h3>Administrator access required</h3><p>This area is restricted to accounts with the server-verified administrator role.</p></div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {allowed && <><div className="surface admin-toolbar"><input placeholder="Search users by name or email" value={query} onChange={e => setQuery(e.target.value)} /><span>{visible.length} accounts</span></div>
        <div className="surface admin-users">
          {loading && <p className="activity-empty">Loading accounts…</p>}
          {visible.map(user => <article className="admin-user" key={user.id}>
            <div className="admin-user-heading"><div><strong>{user.full_name || 'Unnamed account'}</strong><small>{user.email}</small></div><span className={user.banned ? 'severity severity-high' : 'severity severity-low'}>{user.banned ? 'Banned' : 'Active'}</span></div>
            <div className="admin-user-meta"><span>Plan: {user.plan_id}</span><span>Credits: {Number(user.paid_credits || 0).toFixed(2)}</span><span>Scans: {user.scan_count}</span><span>{user.email_confirmed_at ? 'Verified' : 'Unverified'}</span></div>
            <div className="admin-actions">
              <select aria-label={'Plan for ' + user.email} id={'plan-' + user.id} defaultValue={user.plan_id}><option value="free">Free</option><option value="pro">Pro</option><option value="premium">Premium</option></select>
              <button className="secondary-button" disabled={!!busy} onClick={() => void action(user.id, 'set_plan', { plan_id: (document.getElementById('plan-' + user.id) as HTMLSelectElement).value, days: 30 })}>Set plan</button>
              <button className="secondary-button" disabled={!!busy} onClick={() => void action(user.id, 'adjust_credits', { delta: 50 })}>Add 50 credits</button>
              <button className="secondary-button" disabled={!!busy} onClick={() => void action(user.id, 'reset_free_scan')}>Reset free scan</button>
              {!user.email_confirmed_at && <button className="secondary-button" disabled={!!busy} onClick={() => void action(user.id, 'verify_email_manually')}>Verify email</button>}
              <button className="secondary-button danger-button" disabled={!!busy} onClick={() => { if (window.confirm((user.banned ? 'Unban ' : 'Ban ') + user.email + '?')) void action(user.id, 'set_banned', { banned: !user.banned }); }}>{user.banned ? 'Unban' : 'Ban'}</button>
            </div>
          </article>)}
          {!loading && !visible.length && <p className="activity-empty">No matching accounts.</p>}
        </div>
      </>}
    </section>
  );
}
