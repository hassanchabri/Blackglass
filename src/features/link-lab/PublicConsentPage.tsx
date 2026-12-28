import { useEffect, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, LoaderCircle, MapPin, ShieldCheck, XCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import LiveSessionPanel from './LiveSessionPanel';

type Campaign = {
  id: string; title: string; page_title: string; page_message: string; brand_name: string;
  accent_color: string; consent_notice: string; template_html?: string; collect_name: boolean; collect_email: boolean;
  collect_organization: boolean; collect_message: boolean; collect_browser: boolean;
  allow_location: boolean;
};
type LocationValue = { latitude: number; longitude: number; accuracy: number };

export default function PublicConsentPage() {
  const { token = '' } = useParams();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [shareBrowser, setShareBrowser] = useState(false);
  const [shareLocation, setShareLocation] = useState(false);
  const [location, setLocation] = useState<LocationValue | null>(null);
  const [locationStatus, setLocationStatus] = useState('');
  const [fields, setFields] = useState({ name: '', email: '', organization: '', message: '' });

  useEffect(() => {
    let active = true;
    supabase.functions.invoke('link-lab', { body: { action: 'resolve', token } })
      .then(({ data, error: invokeError }) => {
        if (!active) return;
        if (invokeError || data?.error || !data?.campaign) setError('This link is invalid, expired, paused or revoked.');
        else setCampaign(data.campaign as Campaign);
      })
      .catch(() => { if (active) setError('This link could not be opened. Please try again later.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  function requestLocation() {
    if (!campaign?.allow_location || !shareLocation) return;
    if (!navigator.geolocation) { setLocationStatus('Location is not supported by this browser.'); return; }
    setLocationStatus('Waiting for your browser permission…');
    navigator.geolocation.getCurrentPosition(
      position => {
        setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy });
        setLocationStatus('Location ready. It will only be sent if you submit this form.');
      },
      () => setLocationStatus('Location was not shared. You can continue without it.'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!campaign || !accepted) return;
    setSending(true); setError('');
    const browserInfo = shareBrowser ? {
      language: navigator.language || '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
      screen: typeof screen !== 'undefined' ? `${screen.width} × ${screen.height}` : '',
      platform: navigator.platform || '',
      userAgent: navigator.userAgent || '',
    } : {};
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('link-lab', {
        body: {
          action: 'submit', token,
          visitor_name: fields.name, visitor_email: fields.email,
          organization: fields.organization, message: fields.message,
          browser_info: browserInfo, location: shareLocation ? location : null,
          consent: { accepted: true, browser: shareBrowser, location: Boolean(shareLocation && location) },
        },
      });
      if (invokeError || data?.error || !data?.submitted) throw new Error('Your submission could not be saved. The link may have expired or reached its limit.');
      setSubmitted(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Submission failed. Please try again.');
    } finally { setSending(false); }
  }

  if (loading) return <main className="public-consent-shell"><div className="public-consent-card"><LoaderCircle className="spin" /> Checking secure link…</div></main>;
  if (error && !campaign) return <main className="public-consent-shell"><div className="public-consent-card"><XCircle size={30} /><h1>Link unavailable</h1><p>{error}</p></div></main>;
  if (denied) return <main className="public-consent-shell"><div className="public-consent-card"><ShieldCheck size={32} /><h1>No information shared</h1><p>You denied the request. BLACKGLASS has not saved a visitor submission from this page.</p></div></main>;
  if (submitted) return <main className="public-consent-shell"><div className="public-consent-card"><CheckCircle2 size={34} /><h1>Submission received</h1><p>Your selected information was submitted successfully. You can close this page.</p></div></main>;
  if (!campaign) return null;

  return <main className="public-consent-shell">
    <section className="public-consent-card" style={{ '--consent-accent': campaign.accent_color } as CSSProperties}>
      <div className="public-consent-brand"><span>{campaign.brand_name}</span><small>SECURE INFORMATION SHARING</small></div>
      <div className="public-consent-heading"><ShieldCheck size={28} /><span>CONSENT REQUEST</span></div>
      <h1>{campaign.page_title}</h1>
      <p className="public-consent-message">{campaign.page_message}</p>
      {campaign.template_html && <iframe className="public-consent-template" title="Imported static website preview" sandbox="" srcDoc={`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'"></head><body>${campaign.template_html}</body></html>`} />}

      <div className="public-consent-notice"><strong>Before you continue</strong><p>{campaign.consent_notice}</p></div>
      <LiveSessionPanel mode="visitor" token={token} />
      <form onSubmit={submit}>
        <div className="public-consent-options">
          <strong>Choose what you want to share</strong>
          {campaign.collect_name && <label className="linklab-field">Name<input value={fields.name} maxLength={120} onChange={e => setFields({...fields,name:e.target.value})} placeholder="Your name" /></label>}
          {campaign.collect_email && <label className="linklab-field">Email address<input type="email" value={fields.email} maxLength={254} onChange={e => setFields({...fields,email:e.target.value})} placeholder="you@example.com" /></label>}
          {campaign.collect_organization && <label className="linklab-field">Organization<input value={fields.organization} maxLength={120} onChange={e => setFields({...fields,organization:e.target.value})} placeholder="Organization (optional)" /></label>}
          {campaign.collect_message && <label className="linklab-field">Message<textarea rows={3} maxLength={2000} value={fields.message} onChange={e => setFields({...fields,message:e.target.value})} placeholder="Your message (optional)" /></label>}
          {campaign.collect_browser && <label className="consent-check"><input type="checkbox" checked={shareBrowser} onChange={e => setShareBrowser(e.target.checked)} /><span><b>Share basic browser/device information</b><small>Language, time zone, screen size, platform and browser identification.</small></span></label>}
          {campaign.allow_location && <div className="consent-location"><label className="consent-check"><input type="checkbox" checked={shareLocation} onChange={e => { setShareLocation(e.target.checked); setLocation(null); setLocationStatus(''); }} /><span><b>Share my one-time location</b><small>GPS coordinates and accuracy. Your browser will ask permission separately.</small></span></label>{shareLocation && <button className="button-secondary" type="button" onClick={requestLocation}><MapPin size={14} /> Request location permission</button>}{locationStatus && <small>{locationStatus}</small>}</div>}
        </div>
        <label className="consent-check consent-accept"><input type="checkbox" required checked={accepted} onChange={e => setAccepted(e.target.checked)} /><span><b>I have read the notice and agree to submit the selected information.</b><small>You can deny instead. Denial does not create a visitor submission.</small></span></label>
        {error && <p className="inline-error" role="alert">{error}</p>}
        <div className="public-consent-actions"><button className="button-primary" type="submit" disabled={!accepted || sending}>{sending ? <LoaderCircle size={15} className="spin" /> : <CheckCircle2 size={15} />} Allow & submit selected information</button><button className="button-secondary" type="button" onClick={() => setDenied(true)}>Deny & leave</button></div>
      </form>
      <p className="public-consent-foot">No passwords, one-time codes, recovery codes, payment information or session tokens are requested. Camera and microphone are accessed only if you separately agree to a live session and press Start live sharing.</p>
    </section>
  </main>;
}
