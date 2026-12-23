import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, FileSearch, ShieldCheck, Workflow } from 'lucide-react';
import { formatDate } from '../../lib/format';
import { getDashboardOverview } from './dashboard.service';

type Overview = Awaited<ReturnType<typeof getDashboardOverview>>;
const areas = [
  { title: 'Assessment management', detail: 'Organise authorised security testing and track its progress.', icon: ShieldCheck },
  { title: 'Reconnaissance', detail: 'Review passive discovery and public information gathered for a target.', icon: FileSearch },
  { title: 'Findings and reports', detail: 'Review evidence and keep assessment records organised.', icon: Workflow },
];

export default function DashboardPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getDashboardOverview()
      .then(data => { if (active) setOverview(data); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load workspace data.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <section className="page-section">
      <div className="section-heading">
        <div><span className="eyebrow">OVERVIEW</span><h2>Workspace overview</h2></div>
        <span className="muted-label">Live account data</span>
      </div>
      {error && <div className="surface notice-error" role="alert">{error}</div>}
      <div className="surface migration-warning"><ShieldCheck size={18} /><div><strong>Assessment execution is temporarily paused</strong><p>Account records, findings, billing, reconnaissance and other workspace areas are being migrated. New scans remain disabled until the secure network egress layer is ready.</p></div></div>
      <div className="metric-grid">
        <article className="surface metric-card"><span>Paid scan credits</span><strong>{loading ? '—' : overview?.credits?.paid_credits ?? 0}</strong></article>
        <article className="surface metric-card"><span>Free scan used</span><strong>{loading ? '—' : overview?.credits?.free_scan_used ? 'Yes' : 'No'}</strong></article>
        <article className="surface metric-card"><span>Recent scans</span><strong>{loading ? '—' : overview?.recentScans.length ?? 0}</strong></article>
        <article className="surface metric-card"><span>Current plan</span><strong className="plan-value">{loading ? '—' : overview?.entitlement?.plan_id ?? 'Free'}</strong></article>
      </div>
      <div className="section-heading subheading"><div><span className="eyebrow">PRODUCT AREAS</span><h2>Workspace modules</h2></div></div>
      <div className="module-grid">
        {areas.map(({ title, detail, icon: Icon }) => (
          <article className="surface module-card" key={title}>
            <span className="module-icon"><Icon size={19} /></span>
            <h3>{title}</h3><p>{detail}</p>
            <span className="module-state">Migration in progress <ArrowUpRight size={14} /></span>
          </article>
        ))}
      </div>
      <div className="section-heading subheading"><div><span className="eyebrow">LATEST ACTIVITY</span><h2>Recent assessments</h2></div></div>
      <div className="surface activity-list">
        {loading && <p className="activity-empty">Loading account activity…</p>}
        {!loading && !error && overview?.recentScans.length === 0 && <p className="activity-empty">No assessments have been recorded yet.</p>}
        {!loading && overview?.recentScans.map(scan => (
          <div className="activity-row" key={scan.id}>
            <span className="activity-icon"><Activity size={16} /></span>
            <div><strong>Website assessment</strong><small>{formatDate(scan.started_at)}</small></div>
            <span className={'scan-status status-' + scan.status}>{scan.status}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
