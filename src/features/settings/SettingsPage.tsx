import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Plus, RefreshCw, Save, Trash2, Webhook } from 'lucide-react';
import {
  addWebhook, createApiKey, deleteWebhook, listApiKeys, listWebhooks,
  loadBranding, revokeApiKey, saveBranding, setWebhookActive,
} from './settings.service';

type ApiKeys = Awaited<ReturnType<typeof listApiKeys>>;
type Webhooks = Awaited<ReturnType<typeof listWebhooks>>;

export default function SettingsPage() {
  const [brand, setBrand] = useState({ brand_name: '', accent_color: '#3fa7b3', logo_url: '' });
  const [keys, setKeys] = useState<ApiKeys>([]);
  const [hooks, setHooks] = useState<Webhooks>([]);
  const [keyName, setKeyName] = useState('');
  const [hookUrl, setHookUrl] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newWebhookSecret, setNewWebhookSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [branding, apiKeys, webhooks] = await Promise.all([loadBranding(), listApiKeys(), listWebhooks()]);
      setBrand({
        brand_name: branding?.brand_name ?? '',
        accent_color: branding?.accent_color ?? '#3fa7b3',
        logo_url: branding?.logo_url ?? '',
      });
      setKeys(apiKeys);
      setHooks(webhooks);
      setError('');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load settings.'); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function submitBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try { await saveBranding(brand); window.dispatchEvent(new CustomEvent('blackglass:branding-updated', { detail: brand })); setNotice('Brand settings saved.'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save branding.'); }
    finally { setBusy(false); }
  }

  async function submitKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNewKey('');
    try {
      const value = await createApiKey(keyName);
      setNewKey(String(value ?? ''));
      setKeyName('');
      await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not create API key.'); }
    finally { setBusy(false); }
  }

  async function submitWebhook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNewWebhookSecret('');
    try { const created = await addWebhook(hookUrl.trim()); setNewWebhookSecret(created.secret); setHookUrl(''); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not add webhook.'); }
    finally { setBusy(false); }
  }

  async function revoke(id: string) {
    try { await revokeApiKey(id); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not revoke API key.'); }
  }

  async function toggleHook(id: string, active: boolean) {
    try { await setWebhookActive(id, active); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update webhook.'); }
  }

  async function removeHook(id: string) {
    try { await deleteWebhook(id); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not delete webhook.'); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">SETTINGS</span><h2>Workspace settings</h2></div><button className="secondary-button" onClick={() => void refresh()}><RefreshCw size={14} /> Refresh</button></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      <form className="surface assessment-form settings-panel" onSubmit={submitBrand}>
        <h3>Workspace branding</h3>
        <label>Workspace name<input maxLength={80} value={brand.brand_name} onChange={e => setBrand({ ...brand, brand_name: e.target.value })} /></label>
        <div className="form-columns">
          <label>Accent colour<input type="color" value={brand.accent_color} onChange={e => setBrand({ ...brand, accent_color: e.target.value })} /></label>
          <label>Logo URL<input type="url" placeholder="https://…" value={brand.logo_url} onChange={e => setBrand({ ...brand, logo_url: e.target.value })} /></label>
        </div>
        <button className="submit-button inline-submit" disabled={busy}><Save size={15} /> Save branding</button>
      </form>
      <div className="surface settings-panel">
        <div className="panel-heading"><div><KeyRound size={17} /><h3>API keys</h3></div></div>
        <p className="form-description">API keys are server-side credentials. Never put them in browser code, public repositories or client-side applications.</p>
        <form className="inline-form" onSubmit={submitKey}><input required maxLength={80} placeholder="Key name" value={keyName} onChange={e => setKeyName(e.target.value)} /><button className="secondary-button" disabled={busy}><Plus size={14} /> Create key</button></form>
        {newKey && <div className="one-time-secret"><strong>Copy this key now. It will not be shown again.</strong><code>{newKey}</code><button className="secondary-button" type="button" onClick={() => void navigator.clipboard.writeText(newKey)}>Copy key</button></div>}
        {keys.map(item => <div className="settings-row" key={item.id}><span><strong>{item.name}</strong><small>{item.key_prefix} · {item.revoked ? 'Revoked' : 'Active'}</small></span>{!item.revoked && <button className="secondary-button" onClick={() => void revoke(item.id)} type="button"><Trash2 size={13} /> Revoke</button>}</div>)}
        {!keys.length && <p className="activity-empty">No API keys created.</p>}
      </div>
      <div className="surface settings-panel">
        <div className="panel-heading"><div><Webhook size={17} /><h3>Webhooks</h3></div></div>
        <p className="form-description">Webhook delivery is paused until secure outbound networking is enabled. The signing secret is shown once when you create an endpoint.</p>
        {newWebhookSecret && <div className="one-time-secret"><strong>Copy this signing secret now. It cannot be retrieved later.</strong><code>{newWebhookSecret}</code><button className="secondary-button" type="button" onClick={() => void navigator.clipboard.writeText(newWebhookSecret)}>Copy signing secret</button></div>}
        <form className="inline-form" onSubmit={submitWebhook}><input required type="url" placeholder="https://your-endpoint.example/webhook" value={hookUrl} onChange={e => setHookUrl(e.target.value)} /><button className="secondary-button" disabled={busy}><Plus size={14} /> Add endpoint</button></form>
        {hooks.map(item => <div className="settings-row" key={item.id}><span><strong>{item.url}</strong><small>{item.last_status ?? 'No deliveries yet'}</small></span><div className="row-actions"><label className="toggle-line"><input type="checkbox" checked={item.active} onChange={e => void toggleHook(item.id, e.target.checked)} /> Active</label><button className="secondary-button" onClick={() => void removeHook(item.id)} type="button" aria-label="Delete webhook"><Trash2 size={13} /></button></div></div>)}
        {!hooks.length && <p className="activity-empty">No webhook endpoints configured.</p>}
      </div>
    </section>
  );
}
