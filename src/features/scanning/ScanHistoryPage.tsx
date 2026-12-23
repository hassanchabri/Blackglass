import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, RefreshCw } from 'lucide-react';
import { listScanHistory } from './scanning.service';
import { formatDate } from '../../lib/format';

type HistoryRows = Awaited<ReturnType<typeof listScanHistory>>;

export default function ScanHistoryPage() {
  const [items, setItems] = useState<HistoryRows>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true); setError('');
    try { setItems(await listScanHistory()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load scan history.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, []);

  return <section className="page-section">
    <div className="section-heading"><div><span className="eyebrow">ASSESSMENTS</span><h2>Scan history</h2></div><button className="secondary-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="surface activity-list">
      {loading && <p className="activity-empty">Loading scan history…</p>}
      {!loading && !items.length && <div className="empty-state"><History size={24}/><h3>No assessments yet</h3><p>Completed and failed assessment records will appear here.</p></div>}
      {items.map(item => {
        const target = item.lab_targets as unknown as { url?: string; label?: string | null } | null;
        return <Link className="history-row" key={item.id} to={'/workspace/reports/' + item.id}>
          <span className="activity-icon"><History size={16}/></span>
          <span className="history-main"><strong>{target?.label || target?.url || 'Website assessment'}</strong><small>{item.profile} · {formatDate(item.started_at)}</small></span>
          <span className={'scan-status status-' + item.status}>{item.status}</span>
          <span className="history-arrow">View report →</span>
        </Link>;
      })}
    </div>
  </section>;
}
