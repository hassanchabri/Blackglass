import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowUpRight, FileSearch, ShieldCheck, Workflow, BookOpen, Bug } from 'lucide-react';
import { formatDate } from '../../lib/format';
import { getDashboardOverview } from './dashboard.service';

type Overview = Awaited<ReturnType<typeof getDashboardOverview>>;
const areas = [
  { title: 'Assessments', detail: 'Manage assessment records. Live scanning is paused pending secure egress.', to: '/workspace/assessments', status: 'Paused', icon: ShieldCheck },
  { title: 'Reconnaissance', detail: 'Review passive DNS, registration and certificate transparency data.', to: '/workspace/reconnaissance', status: 'Available', icon: FileSearch },
  { title: 'Findings and reports', detail: 'Review evidence, severity, remediation and exportable reports.', to: '/workspace/reports', status: 'Available', icon: Workflow },
  { title: 'Learning lab', detail: 'Practice security concepts in isolated browser-only simulations.', to: '/workspace/learning-lab', status: 'Available', icon: BookOpen },
  { title: 'Bug bounty', detail: 'Maintain programme details and explicit asset scope.', to: '/workspace/bug-bounty', status: 'Available', icon: Bug },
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
      <div className="section-heading"><div><span className="eyebrow">OVERVIEW</span><h2>Workspace overview</h2></div><span className="muted-label">Live account data</span></div>
      {error && <div className="surface notice-error" role="alert">{error}</div>}
      <div className="surface migration-warning"><ShieldCheck size={18} /><div><strong>Live scanning and scheduled execution are paused</strong><p>BLACKGLASS will not send requests to user-supplied targets until the secure network egress layer is ready. Passive reconnaissance and isolated learning exercises remain available.</p></div></div>
      <div className="metric-grid">
        <article className="surface metric-card"><span>Paid scan credits</span><strong>{loading ? '—' : overview?.credits?.paid_credits ?? 0}</strong></article>
        <article className="surface metric-card"><span>Free scan used</span><strong>{loading ? '—' : overview?.credits?.free_scan_used ? 'Yes' : 'No'}</strong></article>
        <article className="surface metric-card"><span>Recent scans</span><strong>{loading ? '—' : overview?.recentScans.length ?? 0}</strong></article>
        <article className="surface metric-card"><span>Current plan</span><strong className="plan-value">{loading ? '—' : overview?.entitlement?.plan_id ?? 'Free'}</strong></article>
      </div>
      <div className="section-heading subheading"><div><span className="eyebrow">PRODUCT AREAS</span><h2>Workspace modules</h2></div></div>
      <div className="module-grid">
        {areas.map(({ title, detail, to, status, icon: Icon }) => (
          <Link className="surface module-card" key={title} to={to}>
            <span className="module-icon"><Icon size={19} /></span>
            <h3>{title}</h3><p>{detail}</p>
            <span className="module-state">{status} <ArrowUpRight size={14} /></span>
          </Link>
        ))}
      </div>
      <div className="section-heading subheading"><div><span className="eyebrow">LATEST ACTIVITY</span><h2>Recent assessments</h2><Link to="/workspace/scan-history">View full history</Link></div></div>
      <div className="surface activity-list">
        {loading && <p className="activity-empty">Loading account activity…</p>}
        {!loading && !error && overview?.recentScans.length === 0 && <p className="activity-empty">No assessments have been recorded yet.</p>}
        {!loading && overview?.recentScans.map(scan => (
          <Link className="activity-row" key={scan.id} to={'/workspace/reports/' + scan.id}>
            <span className="activity-icon"><Activity size={16} /></span>
            <div><strong>Website assessment</strong><small>{formatDate(scan.started_at)}</small></div>
            <span className={'scan-status status-' + scan.status}>{scan.status}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
