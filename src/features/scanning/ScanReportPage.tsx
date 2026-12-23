import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Printer, ShieldCheck } from 'lucide-react';
import { getScanReport } from './scanning.service';
import { formatDate } from '../../lib/format';

type Report = Awaited<ReturnType<typeof getScanReport>>;

function saveFile(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click();
  URL.revokeObjectURL(url);
}

export default function ScanReportPage() {
  const { scanId = '' } = useParams();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getScanReport(scanId).then(data => { if (active) setReport(data); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load report.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scanId]);

  if (loading) return <section className="page-section"><p className="activity-empty">Loading assessment report…</p></section>;
  if (error || !report) return <section className="page-section"><div className="surface empty-state"><h2>Report unavailable</h2><p>{error || 'This report could not be found.'}</p><Link to="/workspace/scan-history">Return to scan history</Link></div></section>;

  const target = report.scan.lab_targets as unknown as { url?: string; label?: string | null } | null;
  const counts = report.findings.reduce<Record<string, number>>((acc, item) => { acc[item.severity] = (acc[item.severity] ?? 0) + 1; return acc; }, {});
  const exportJson = () => saveFile('blackglass-assessment-' + scanId + '.json', JSON.stringify(report, null, 2), 'application/json');
  const exportCsv = () => {
    const columns = ['title','category','severity','confidence','affected_endpoint','evidence','remediation','status'];
    const cell = (value: unknown) => { const text = String(value ?? ''); return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text; };
    const rows = [columns.join(','), ...report.findings.map(item => columns.map(key => cell((item as Record<string, unknown>)[key])).join(','))];
    saveFile('blackglass-findings-' + scanId + '.csv', rows.join('\r\n'), 'text/csv;charset=utf-8');
  };

  return <section className="page-section report-page">
    <div className="section-heading no-print"><div><span className="eyebrow">REPORT / {scanId.slice(0, 8)}</span><h2>Assessment report</h2></div><div className="row-actions"><button className="secondary-button" onClick={exportCsv}><Download size={14}/> CSV</button><button className="secondary-button" onClick={exportJson}><Download size={14}/> JSON</button><button className="secondary-button" onClick={() => window.print()}><Printer size={14}/> Print / PDF</button></div></div>
    <article className="surface report-cover">
      <span className="eyebrow">BLACKGLASS / SECURITY ASSESSMENT</span><h1>{target?.label || 'Website assessment'}</h1><p>{target?.url || 'Target URL unavailable'}</p>
      <div className="report-meta"><span><small>STATUS</small><strong>{report.scan.status}</strong></span><span><small>PROFILE</small><strong>{report.scan.profile}</strong></span><span><small>STARTED</small><strong>{formatDate(report.scan.started_at)}</strong></span><span><small>FINISHED</small><strong>{formatDate(report.scan.finished_at)}</strong></span></div>
    </article>
    <div className="report-counts">{['critical','high','medium','low','informational'].map(level => <div className="surface" key={level}><small>{level}</small><strong>{counts[level] ?? 0}</strong></div>)}</div>
    <div className="section-heading subheading"><div><span className="eyebrow">FINDINGS</span><h2>{report.findings.length} recorded findings</h2></div></div>
    <div className="report-findings">
      {report.findings.map(item => <article className="surface report-finding" key={item.id}>
        <div className="finding-heading"><div><span className="eyebrow">{item.category}</span><h3>{item.title}</h3></div><span className={'severity severity-' + item.severity}>{item.severity}</span></div>
        <p className="finding-explanation">{item.technical_explanation || 'No technical explanation was recorded.'}</p>
        {item.affected_endpoint && <p className="report-endpoint">{item.affected_endpoint}</p>}
        <ReportField title="Evidence" value={item.evidence}/>
        <ReportField title="Potential impact" value={item.potential_impact}/>
        <ReportField title="Verification steps" value={item.verification_steps}/>
        <ReportField title="Remediation" value={item.remediation}/>
        <div className="report-finding-foot"><span>Confidence: {item.confidence}</span><span>Status: {item.status}</span>{item.owasp_reference && <span>{item.owasp_reference}</span>}</div>
      </article>)}
      {!report.findings.length && <div className="surface empty-state"><ShieldCheck size={24}/><h3>No findings recorded</h3><p>This assessment did not record any findings.</p></div>}
    </div>
    {report.scan.error && <div className="surface report-error"><strong>Assessment error</strong><p>{report.scan.error}</p></div>}
    <div className="no-print"><Link to="/workspace/scan-history">← Back to scan history</Link></div>
  </section>;
}

function ReportField({ title, value }: { title: string; value: string | null }) {
  if (!value) return null;
  return <section className="report-field"><h4>{title}</h4><p>{value}</p></section>;
}
