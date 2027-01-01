import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Ban, Check, Copy, ExternalLink, FileDown, Link2, LoaderCircle, Pause, Play, Plus, RefreshCw, Upload, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import LiveSessionPanel from './LiveSessionPanel';

type Campaign = {
  id: string; title: string; page_title: string; page_message: string; brand_name: string;
  accent_color: string; consent_notice: string; collect_name: boolean; collect_email: boolean;
  collect_organization: boolean; collect_message: boolean; collect_browser: boolean;
  allow_location: boolean; status: 'active' | 'paused' | 'revoked'; expires_at: string | null;
  max_visits: number | null; visit_count: number; created_at: string;
};
type Submission = {
  id: string; campaign_id: string; visitor_name: string | null; visitor_email: string | null;
  organization: string | null; message: string | null; browser_info: Record<string, string>;
  location: { latitude: number; longitude: number; accuracy: number; capturedAt?: string } | null;
  consent: { accepted: boolean; browser?: boolean; location?: boolean; acceptedAt?: string };
  submitted_at: string;
};
type FormState = {
  title: string; pageTitle: string; pageMessage: string; brandName: string; accentColor: string;
  consentNotice: string; collectName: boolean; collectEmail: boolean; collectOrganization: boolean;
  collectMessage: boolean; collectBrowser: boolean; allowLocation: boolean; expiryDays: number;
  maxVisits: string;
};
const initialForm: FormState = {
  title: '', pageTitle: 'Welcome', pageMessage: 'Please review this information and choose what you want to share.',
  brandName: 'BLACKGLASS', accentColor: '#14b8a6',
  consentNotice: 'We will only collect the information you explicitly choose to share below. If you deny consent, no visitor information will be saved.',
  collectName: true, collectEmail: false, collectOrganization: false, collectMessage: false,
  collectBrowser: true, allowLocation: false, expiryDays: 30, maxVisits: '',
};

function csvCell(value: unknown) {
  const text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}

export default function LinkLabPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [form, setForm] = useState<FormState>(initialForm);
  const [showBuilder, setShowBuilder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [freshLinks, setFreshLinks] = useState<Record<string, string>>({});
  const [selectedCampaign, setSelectedCampaign] = useState('all');
  const [templateHtml, setTemplateHtml] = useState('');

  const invoke = useCallback(async (payload: Record<string, unknown>) => {
    const { data, error: invokeError } = await supabase.functions.invoke('link-lab', { body: payload });
    if (invokeError) throw new Error(invokeError.message || 'Link Lab request failed.');
    if (data?.error) throw new Error(String(data.error).replaceAll('_', ' '));
    return data;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await invoke({ action: 'list' });
      setCampaigns(data.campaigns || []);
      setSubmissions(data.submissions || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load Link Lab data.');
    } finally {
      setLoading(false);
    }
  }, [invoke]);

  useEffect(() => { void refresh(); }, [refresh]);

  const filteredSubmissions = useMemo(
    () => selectedCampaign === 'all' ? submissions : submissions.filter(item => item.campaign_id === selectedCampaign),
    [submissions, selectedCampaign],
  );

  function sanitizeTemplate(source: string) {
    const parsed = new DOMParser().parseFromString(source, 'text/html');
    parsed.querySelectorAll('script,iframe,object,embed,form,input,button,textarea,select,option,link,meta,base,video,audio,source,track,svg,canvas').forEach(node => node.remove());
    parsed.querySelectorAll('*').forEach(node => {
      Array.from(node.attributes).forEach(attribute => {
        const name = attribute.name.toLowerCase();
        const value = attribute.value;
        if (name.startsWith('on') || ['srcdoc','action','formaction','href','srcset','background','poster','data','cite','longdesc','manifest','ping','xlink:href'].includes(name)) node.removeAttribute(attribute.name);
        if (name === 'src' && !(node.tagName === 'IMG' && /^data:image\/(png|jpeg|gif|webp);base64,/i.test(value))) node.removeAttribute(attribute.name);
        if (name === 'style' && /(url\s*\(|expression\s*\(|javascript:|@import)/i.test(value)) node.removeAttribute(attribute.name);
      });
      if (node.tagName === 'STYLE') {
        node.textContent = (node.textContent || '').replace(/@import[^;]*;?/gi, '').replace(/url\s*\([^)]*\)/gi, 'none').replace(/expression\s*\([^)]*\)/gi, 'none').slice(0, 12000);
      }
    });
    parsed.head.querySelectorAll('style').forEach(style => parsed.body.prepend(style));
    return parsed.body.innerHTML.slice(0, 25000);
  }

  async function importTemplate(file?: File) {
    if (!file) return;
    if (file.size > 1024 * 1024) { setError('HTML template must be smaller than 1 MB.'); return; }
    try {
      const source = await file.text();
      const parsed = new DOMParser().parseFromString(source, 'text/html');
      const safeHtml = sanitizeTemplate(source);
      if (safeHtml.length > 25000) { setError('The cleaned template is still too large. Use a smaller HTML file.'); return; }
      const title = parsed.querySelector('h1')?.textContent?.trim() || parsed.title || file.name.replace(/\.html?$/i, '');
      const paragraph = Array.from(parsed.querySelectorAll('p')).map(p => p.textContent?.trim()).filter(Boolean).slice(0, 4).join(' ');
      setTemplateHtml(safeHtml);
      setForm(current => ({ ...current, pageTitle: title.slice(0, 120), pageMessage: (paragraph || parsed.body.textContent?.trim() || current.pageMessage).slice(0, 1000) }));
      setNotice('Static template imported. Scripts, forms, inputs, external links and external resources are removed; the preview runs in a sandbox.');
    } catch {
      setError('This HTML file could not be read.');
    }
  }

  async function createCampaign(event: FormEvent) {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const data = await invoke({
        action: 'create', title: form.title, page_title: form.pageTitle, page_message: form.pageMessage,
        brand_name: form.brandName, accent_color: form.accentColor, consent_notice: form.consentNotice,
        collect_name: form.collectName, collect_email: form.collectEmail,
        collect_organization: form.collectOrganization, collect_message: form.collectMessage,
        collect_browser: form.collectBrowser, allow_location: form.allowLocation, template_html: templateHtml,
        expiry_days: form.expiryDays, max_visits: form.maxVisits || null,
      });
      const url = `${window.location.origin}${import.meta.env.BASE_URL}#share/${data.token}`;
      setFreshLinks(current => ({ ...current, [data.campaign.id]: url }));
      setNotice('Campaign created. Copy and test its link before sharing it.');
      setShowBuilder(false); setForm(initialForm); setTemplateHtml('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Campaign could not be created.');
    } finally { setSaving(false); }
  }

  async function rotateLink(campaign: Campaign) {
    setError(''); setNotice('');
    try {
      const data = await invoke({ action: 'rotate', id: campaign.id });
      const url = `${window.location.origin}${import.meta.env.BASE_URL}#share/${data.token}`;
      setFreshLinks(current => ({ ...current, [campaign.id]: url }));
      setNotice('A new link was generated. The previous link is now invalid.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not generate a new link.'); }
  }

  async function exportWord(campaign: Campaign) {
    setError(''); setNotice('');
    try {
      const data = await invoke({ action: 'report', id: campaign.id });
      const binary = atob(data.base64 as string);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = String(data.filename || 'blackglass-link-lab-report.docx'); anchor.click();
      URL.revokeObjectURL(url);
      setNotice('Word report generated and downloaded.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Word report could not be generated.'); }
  }

  async function changeStatus(campaign: Campaign, status: Campaign['status']) {
    setError('');
    try {
      await invoke({ action: 'status', id: campaign.id, status });
      setNotice(`Campaign ${status}.`);
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Campaign status could not be changed.'); }
  }

  async function copyLink(campaign: Campaign) {
    const url = freshLinks[campaign.id];
    if (!url) { await rotateLink(campaign); return; }
    try { await navigator.clipboard.writeText(url); setNotice('Campaign link copied.'); }
    catch { setNotice(url); }
  }

  function exportCsv() {
    const rows = [
      ['Campaign', 'Visitor name', 'Email', 'Organization', 'Message', 'Browser information', 'Location', 'Consent time', 'Submitted at'],
      ...filteredSubmissions.map(item => [
        campaigns.find(c => c.id === item.campaign_id)?.title || item.campaign_id,
        item.visitor_name, item.visitor_email, item.organization, item.message,
        item.browser_info, item.location, item.consent?.acceptedAt, item.submitted_at,
      ]),
    ];
    const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'blackglass-link-lab-submissions.csv'; anchor.click();
    URL.revokeObjectURL(url);
  }

  const activeCount = campaigns.filter(c => c.status === 'active').length;
  return (
    <section className="page-stack linklab-workspace">
      <div className="page-heading">
        <div><span className="eyebrow">CAMPAIGN & CONSENT MANAGEMENT</span><h2>Link Lab</h2><p>Create branded consent pages, share links and review information visitors explicitly submit.</p></div>
        <button className="button-primary" onClick={() => { setShowBuilder(v => !v); setError(''); }}><Plus size={16} /> Create campaign</button>
      </div>

      <LiveSessionPanel mode="owner" />

      <div className="linklab-stats">
        <div className="panel-card"><span>Campaigns</span><strong>{campaigns.length}</strong></div>
        <div className="panel-card"><span>Active links</span><strong>{activeCount}</strong></div>
        <div className="panel-card"><span>Consented submissions</span><strong>{submissions.length}</strong></div>
      </div>

      {error && <div className="inline-error" role="alert">{error}</div>}
      {notice && <div className="notice-card" role="status"><Check size={18} /><span>{notice}</span></div>}

      {showBuilder && <form className="panel-card linklab-builder" onSubmit={createCampaign}>
        <div className="panel-card-heading"><Link2 size={20} /><div><h3>Campaign builder</h3><p>Build a page for a site, service or training campaign you own or are authorized to reproduce.</p></div></div>
        <label className="linklab-field">Internal campaign name<input required maxLength={120} value={form.title} onChange={e => setForm({...form,title:e.target.value})} placeholder="e.g. Website security awareness - December" /></label>
        <div className="linklab-import"><label className="button-secondary"><Upload size={15} /> Import authorized HTML text<input type="file" accept=".html,.htm,text/html" hidden onChange={e => void importTemplate(e.target.files?.[0])} /></label><small>Imports safe text only. Scripts, forms and external resources are discarded.</small></div>
        {templateHtml && <div className="linklab-template-preview"><strong>Imported static website preview</strong><iframe title="Sanitized website template preview" sandbox="" srcDoc={`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'"></head><body>${templateHtml}</body></html>`} /></div>}
        <div className="linklab-form-grid">
          <label className="linklab-field">Page heading<input required maxLength={120} value={form.pageTitle} onChange={e => setForm({...form,pageTitle:e.target.value})} /></label>
          <label className="linklab-field">Brand name<input required maxLength={80} value={form.brandName} onChange={e => setForm({...form,brandName:e.target.value})} /></label>
        </div>
        <label className="linklab-field">Page message<textarea required maxLength={1000} rows={3} value={form.pageMessage} onChange={e => setForm({...form,pageMessage:e.target.value})} /></label>
        <div className="linklab-form-grid">
          <label className="linklab-field">Accent colour<input type="color" value={form.accentColor} onChange={e => setForm({...form,accentColor:e.target.value})} /></label>
          <label className="linklab-field">Link expires in<select value={form.expiryDays} onChange={e => setForm({...form,expiryDays:Number(e.target.value)})}><option value={1}>1 day</option><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>365 days</option></select></label>
          <label className="linklab-field">Maximum accepted submissions<input type="number" min="1" max="10000" value={form.maxVisits} onChange={e => setForm({...form,maxVisits:e.target.value})} placeholder="Unlimited" /></label>
        </div>
        <label className="linklab-field">Consent explanation<textarea required minLength={20} maxLength={1500} rows={3} value={form.consentNotice} onChange={e => setForm({...form,consentNotice:e.target.value})} /></label>
        <div className="linklab-consent-options"><strong>Information visitors may choose to share</strong>
          {([
            ['collectName','Name field'],['collectEmail','Email address'],['collectOrganization','Organization'],['collectMessage','Message or notes'],['collectBrowser','Basic browser/device summary'],['allowLocation','One-time GPS location'],
          ] as const).map(([key,label]) => <label key={key}><input type="checkbox" checked={form[key]} onChange={e => setForm({...form,[key]:e.target.checked})} /> {label}</label>)}
          <p>Each optional item requires a separate visitor choice. Denying consent saves no visitor submission. Camera and microphone are never accessed unless a visitor separately agrees to a live session and presses Start live sharing.</p>
        </div>
        <div className="button-row"><button className="button-primary" type="submit" disabled={saving}>{saving ? <LoaderCircle size={15} className="spin" /> : <Plus size={15} />} Create secure link</button><button type="button" className="button-secondary" onClick={() => setShowBuilder(false)}>Cancel</button></div>
      </form>}

      <div className="panel-card">
        <div className="linklab-section-heading"><div><h3>Campaigns & links</h3><p>Manage active, paused and revoked campaigns.</p></div><button className="button-secondary" onClick={() => void refresh()}><RefreshCw size={14} /> Refresh</button></div>
        {loading ? <div className="linklab-empty"><LoaderCircle className="spin" /> Loading campaign records…</div> : campaigns.length === 0 ? <div className="linklab-empty"><Link2 size={24} /><strong>No campaigns yet</strong><span>Create your first campaign to generate a shareable consent link.</span></div> :
          <div className="linklab-campaign-list">{campaigns.map(campaign => <article className="linklab-campaign" key={campaign.id}>
            <div className="linklab-campaign-main"><div><strong>{campaign.title}</strong><span className={`campaign-status status-${campaign.status}`}>{campaign.status}</span></div><small>{campaign.page_title} · {campaign.visit_count} accepted submissions · Expires {campaign.expires_at ? new Date(campaign.expires_at).toLocaleDateString() : 'never'}</small></div>
            <div className="button-row">
              <button className="button-primary" onClick={() => void copyLink(campaign)}><Copy size={14} /> {freshLinks[campaign.id] ? 'Copy link' : 'Generate link'}</button><button className="button-secondary" onClick={() => void exportWord(campaign)}><FileDown size={14} /> Word report</button>
              {freshLinks[campaign.id] && <a className="button-secondary" href={freshLinks[campaign.id]} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Preview</a>}
              {campaign.status === 'active' && <button className="button-secondary" onClick={() => void changeStatus(campaign,'paused')}><Pause size={14} /> Pause</button>}
              {campaign.status === 'paused' && <button className="button-secondary" onClick={() => void changeStatus(campaign,'active')}><Play size={14} /> Resume</button>}
              {campaign.status !== 'revoked' && <button className="button-danger" onClick={() => void changeStatus(campaign,'revoked')}><Ban size={14} /> Revoke</button>}
            </div>
          </article>)}</div>}
      </div>

      <div className="panel-card">
        <div className="linklab-section-heading"><div><h3>Visitor submissions</h3><p>Only submissions made after explicit consent appear here. Denied visitors are not recorded.</p></div><div className="button-row"><select aria-label="Filter submissions" value={selectedCampaign} onChange={e => setSelectedCampaign(e.target.value)}><option value="all">All campaigns</option>{campaigns.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select><button className="button-secondary" onClick={exportCsv} disabled={filteredSubmissions.length === 0}><FileDown size={14} /> Export CSV</button></div></div>
        {filteredSubmissions.length === 0 ? <div className="linklab-empty"><Users size={24} /><strong>No consented submissions yet</strong><span>When a visitor accepts the disclosure and submits the selected fields, their record will appear here.</span></div> :
          <div className="linklab-submission-list">{filteredSubmissions.map(item => <article key={item.id} className="linklab-submission">
            <div><strong>{item.visitor_name || 'Visitor'}</strong><small>{campaigns.find(c => c.id === item.campaign_id)?.title || 'Campaign'} · {new Date(item.submitted_at).toLocaleString()}</small></div>
            <div className="submission-details">{item.visitor_email && <span>{item.visitor_email}</span>}{item.organization && <span>{item.organization}</span>}{item.message && <p>{item.message}</p>}{Object.keys(item.browser_info || {}).length > 0 && <small>Browser: {Object.entries(item.browser_info).map(([k,v]) => `${k}: ${v}`).join(' · ')}</small>}{item.location && <small>Location: {item.location.latitude.toFixed(5)}, {item.location.longitude.toFixed(5)} (±{Math.round(item.location.accuracy)}m)</small>}<small>Consent accepted: {item.consent?.acceptedAt ? new Date(item.consent.acceptedAt).toLocaleString() : 'Yes'}</small></div>
          </article>)}</div>}
      </div>
      <div className="notice-card"><Check size={18} /><div><strong>Privacy & security</strong><p>Link tokens are stored as SHA-256 hashes. Campaign data is owner-scoped. Real passwords, OTPs, recovery codes, session cookies and payment details are never requested or stored. A visitor's location is requested only when the campaign allows it and the visitor separately opts in.</p></div></div>
    </section>
  );
}
