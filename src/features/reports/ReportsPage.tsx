import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { listFindings, updateFindingStatus } from './reports.service';
import { formatDate } from '../../lib/format';

type Findings = Awaited<ReturnType<typeof listFindings>>;

export default function ReportsPage() {
  const [findings, setFindings] = useState<Findings>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setFindings(await listFindings()); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load findings.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function changeStatus(id: string, status: 'new' | 'confirmed' | 'false_positive' | 'fixed') {
    try {
      await updateFindingStatus(id, status);
      setFindings(current => current.map(item => item.id === id ? { ...item, status } : item));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to update finding.'); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">REPORTING</span><h2>Security findings</h2></div><button className="secondary-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14} /> Refresh</button></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="surface activity-list">
        {loading && <p className="activity-empty">Loading findings…</p>}
        {!loading && findings.length === 0 && <p className="activity-empty">No findings have been recorded.</p>}
        {!loading && findings.map(item => (
          <article className="finding-row" key={item.id}>
            <div className="finding-main"><strong>{item.title}</strong><small>{item.category} · {formatDate(item.created_at)}</small><Link className="finding-report-link" to={"/workspace/reports/" + item.scan_id}>View assessment report</Link></div>
            <span className={'severity severity-' + item.severity}>{item.severity}</span>
            <select aria-label={'Status for ' + item.title} value={item.status} onChange={e => void changeStatus(item.id, e.target.value as 'new' | 'confirmed' | 'false_positive' | 'fixed')}>
              <option value="new">New</option><option value="confirmed">Confirmed</option><option value="false_positive">False positive</option><option value="fixed">Fixed</option>
            </select>
          </article>
        ))}
      </div>
    </section>
  );
}
