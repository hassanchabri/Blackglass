import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, PauseCircle, RefreshCw, Trash2 } from 'lucide-react';
import { deleteSchedule, listSchedules, setScheduleActive } from './scheduling.service';
import { formatDate } from '../../lib/format';

type Schedules = Awaited<ReturnType<typeof listSchedules>>;

export default function SchedulingPage() {
  const [items, setItems] = useState<Schedules>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setItems(await listSchedules()); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load schedules.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function toggle(id: string, active: boolean) {
    try { await setScheduleActive(id, active); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to update schedule.'); }
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this scheduled assessment?')) return;
    try { await deleteSchedule(id); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to delete schedule.'); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">AUTOMATION</span><h2>Scheduled assessments</h2></div><button className="secondary-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14} /> Refresh</button></div>
      <div className="surface migration-warning">
        <PauseCircle size={18} />
        <div><strong>Scheduled execution is paused</strong><p>BLACKGLASS will not run scheduled scans until its network egress proxy can pin DNS resolution to the connected IP and enforce private-address protections. Existing schedules are preserved.</p></div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="surface activity-list">
        {loading && <p className="activity-empty">Loading schedules…</p>}
        {!loading && items.length === 0 && <p className="activity-empty">No schedules have been created.</p>}
        {!loading && items.map(item => (
          <article className="schedule-row" key={item.id}>
            <span className="activity-icon"><CalendarClock size={17} /></span>
            <div className="schedule-main"><strong>{item.label || item.url}</strong><small>{item.profile} · {item.frequency} · {item.hour_utc}:00 UTC</small><small>Next run: {formatDate(item.next_run_at)} · Last status: {item.last_status || 'Not run'}</small></div>
            <label className="toggle-line"><input type="checkbox" checked={item.active} disabled={!item.active} onChange={e => void toggle(item.id, e.target.checked)} /> Active</label>
            <button className="secondary-button" type="button" onClick={() => void remove(item.id)} aria-label="Delete schedule"><Trash2 size={14} /></button>
          </article>
        ))}
      </div>
    </section>
  );
}
