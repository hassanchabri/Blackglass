import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Activity, Play, RefreshCw } from 'lucide-react';
import { listScans, requestSecurityScan } from './scanning.service';
import { formatDate } from '../../lib/format';

type ScanList = Awaited<ReturnType<typeof listScans>>;

export default function AssessmentsPage() {
  const [scans, setScans] = useState<ScanList>([]);
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [profile, setProfile] = useState<'passive' | 'standard' | 'advanced'>('passive');
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try { setScans(await listScans()); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load assessments.'); }
    finally { setRefreshing(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authorized) { setError('Confirm that you own or have permission to assess this target.'); return; }
    setLoading(true); setError(''); setNotice('');
    try {
      const result = await requestSecurityScan({ url: url.trim(), label: label.trim() || null, profile, authorized: true });
      setNotice('Assessment completed. ' + String(result.findings_count ?? 0) + ' findings recorded.');
      setUrl(''); setLabel(''); setAuthorized(false);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The assessment could not be completed.');
    } finally { setLoading(false); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">ASSESSMENTS</span><h2>Website assessments</h2></div><button className="secondary-button" onClick={() => void refresh()} disabled={refreshing}><RefreshCw size={14} /> Refresh</button></div>
      <div className="surface migration-warning"><Activity size={18} /><div><strong>Live scanning is paused during security hardening</strong><p>The previous scanner had a DNS-rebinding gap. BLACKGLASS will not send requests to user-supplied targets until a DNS-pinning egress proxy is in place.</p></div></div>
      <form className="surface assessment-form" onSubmit={submit}>
        <h3>Start an assessment</h3>
        <p className="form-description">Only assess websites you own or are explicitly authorised to test.</p>
        <label>Target URL<input type="url" required placeholder="https://your-authorised-domain.com" value={url} onChange={e => setUrl(e.target.value)} /></label>
        <div className="form-columns">
          <label>Label (optional)<input maxLength={120} value={label} onChange={e => setLabel(e.target.value)} placeholder="Production website" /></label>
          <label>Assessment profile<select value={profile} onChange={e => setProfile(e.target.value as typeof profile)}><option value="passive">Passive</option><option value="standard">Standard</option><option value="advanced">Advanced</option></select></label>
        </div>
        <label className="consent-line"><input type="checkbox" checked={authorized} onChange={e => setAuthorized(e.target.checked)} /> I own this target or have explicit permission to assess it.</label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-success" role="status">{notice}</p>}
        <button className="submit-button inline-submit" type="submit" disabled={true}><Play size={15} />{loading ? 'Assessment running…' : 'Start assessment'}</button>
      </form>
      <div className="section-heading subheading"><div><span className="eyebrow">HISTORY</span><h2>Recent assessments</h2></div></div>
      <div className="surface activity-list">
        {refreshing && <p className="activity-empty">Loading assessment history…</p>}
        {!refreshing && scans.length === 0 && <p className="activity-empty">No assessments recorded yet.</p>}
        {!refreshing && scans.map(scan => (
          <div className="activity-row" key={scan.id}>
            <span className="activity-icon"><Activity size={16} /></span>
            <div><strong>Assessment · {scan.profile}</strong><small>{formatDate(scan.started_at)}</small></div>
            <span className={'scan-status status-' + scan.status}>{scan.status}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
