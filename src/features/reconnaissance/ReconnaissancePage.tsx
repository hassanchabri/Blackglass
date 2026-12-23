import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Radar, RefreshCw } from 'lucide-react';
import { runDomainLookup } from './reconnaissance.service';
import { formatDate } from '../../lib/format';
import { supabase } from '../../lib/supabase';

type Lookup = {
  id: string; domain: string; status: string; dns: unknown; rdap: unknown;
  certs: unknown; subdomains: unknown; security_contact: unknown; created_at: string; error: string | null;
};

export default function ReconnaissancePage() {
  const [domain, setDomain] = useState('');
  const [authorized, setAuthorized] = useState(false);
  const [records, setRecords] = useState<Lookup[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error: queryError } = await supabase.from('lab_osint_lookups')
      .select('id,domain,status,dns,rdap,certs,subdomains,security_contact,created_at,error')
      .order('created_at', { ascending: false }).limit(10);
    if (queryError) setError(queryError.message);
    else setRecords((data ?? []) as Lookup[]);
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authorized) { setError('Confirm that you own this domain or have permission to perform reconnaissance.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await runDomainLookup(domain);
      setNotice('Reconnaissance completed.');
      setDomain(''); setAuthorized(false);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The lookup could not be completed.');
    } finally { setBusy(false); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">RECONNAISSANCE</span><h2>Domain intelligence</h2></div><button className="secondary-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14} /> Refresh</button></div>
      <div className="surface migration-warning"><Radar size={18} /><div><strong>Passive lookups only</strong><p>DNS and certificate-transparency data are available. RDAP and direct target requests remain paused until secure redirect handling is ready. Direct requests to a target domain for security.txt are paused until secure egress is available.</p></div></div>
      <form className="surface assessment-form" onSubmit={submit}>
        <h3>Run a passive domain lookup</h3>
        <p className="form-description">Collect public DNS, registration, certificate and security-contact information.</p>
        <label>Domain<input required value={domain} onChange={e => setDomain(e.target.value)} placeholder="your-authorised-domain.com" /></label>
        <label className="consent-line"><input type="checkbox" checked={authorized} onChange={e => setAuthorized(e.target.checked)} /> I own this domain or have permission to perform this lookup.</label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-success" role="status">{notice}</p>}
        <button className="submit-button inline-submit" type="submit" disabled={busy || !authorized}><Radar size={15} />{busy ? 'Looking up domain…' : 'Run lookup'}</button>
      </form>
      <div className="section-heading subheading"><div><span className="eyebrow">HISTORY</span><h2>Recent lookups</h2></div></div>
      <div className="surface activity-list">
        {loading && <p className="activity-empty">Loading lookup history…</p>}
        {!loading && records.length === 0 && <p className="activity-empty">No lookups recorded yet.</p>}
        {!loading && records.map(item => (
          <details className="lookup-record" key={item.id}>
            <summary><span><strong>{item.domain}</strong><small>{formatDate(item.created_at)}</small></span><em>{item.status}</em></summary>
            {item.error && <p className="form-error">{item.error}</p>}
            <div className="lookup-data">
              {(['dns', 'rdap', 'certs', 'subdomains', 'security_contact'] as const).map(key => <section key={key}><h4>{key.replace('_', ' ')}</h4><pre>{JSON.stringify(item[key], null, 2) ?? 'Unavailable'}</pre></section>)}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
