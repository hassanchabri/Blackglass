import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';

type Program = { id: string; owner_id: string; company_name: string; program_name: string; status: string; summary: string | null; eligibility_rules: string[]; rules_of_engagement: string[]; required_submission_info: string | null; reward_info: string | null; safe_harbor_statement: string | null; contact_email: string | null; created_at: string };
type Scope = { id: string; asset_type: string; asset_value: string; in_scope: boolean; notes: string | null };

export default function BugBountyPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [selected, setSelected] = useState<Program | null>(null);
  const [scope, setScope] = useState<Scope[]>([]);
  const [form, setForm] = useState({ company_name: '', program_name: '', summary: '', eligibility: '', rules: '', required: '', rewards: '', safe_harbor: '', contact: '' });
  const [asset, setAsset] = useState({ asset_type: 'domain', asset_value: '', in_scope: true, notes: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error: queryError } = await supabase.from('bb_programs').select('id,owner_id,company_name,program_name,status,summary,eligibility_rules,rules_of_engagement,required_submission_info,reward_info,safe_harbor_statement,contact_email,created_at').order('created_at', { ascending: false });
    if (queryError) setError(queryError.message); else setPrograms((data ?? []) as Program[]);
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function createProgram(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error('Sign in to create a program.');
      const { data, error: insertError } = await supabase.from('bb_programs').insert({
        owner_id: auth.user.id, company_name: form.company_name.trim(), program_name: form.program_name.trim(),
        summary: form.summary.trim() || null, eligibility_rules: form.eligibility.split('\n').map(x => x.trim()).filter(Boolean),
        rules_of_engagement: form.rules.split('\n').map(x => x.trim()).filter(Boolean),
        required_submission_info: form.required.trim() || null, reward_info: form.rewards.trim() || null,
        safe_harbor_statement: form.safe_harbor.trim() || null, contact_email: form.contact.trim() || null,
      }).select().single();
      if (insertError) throw insertError;
      setSelected(data as Program); setForm({ company_name: '', program_name: '', summary: '', eligibility: '', rules: '', required: '', rewards: '', safe_harbor: '', contact: '' });
      setNotice('Program created as a draft. Add and review its scope before publishing.'); await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to create program.'); }
    finally { setBusy(false); }
  }

  async function loadScope(program: Program) {
    setSelected(program); setError('');
    const { data, error: scopeError } = await supabase.from('bb_program_scope').select('id,asset_type,asset_value,in_scope,notes').eq('program_id', program.id).order('created_at');
    if (scopeError) setError(scopeError.message); else setScope((data ?? []) as Scope[]);
  }

  async function addAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    setBusy(true); setError('');
    try {
      const { error: insertError } = await supabase.from('bb_program_scope').insert({ program_id: selected.id, ...asset, asset_value: asset.asset_value.trim() });
      if (insertError) throw insertError;
      setAsset({ asset_type: 'domain', asset_value: '', in_scope: true, notes: '' });
      await loadScope(selected);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to add scope entry.'); }
    finally { setBusy(false); }
  }

  async function setStatus(program: Program, status: 'draft' | 'active' | 'paused' | 'closed') {
    try {
      const { error: updateError } = await supabase.from('bb_programs').update({ status }).eq('id', program.id);
      if (updateError) throw updateError;
      await refresh();
      const updated = { ...program, status }; setSelected(updated);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to update program.'); }
  }

  async function removeProgram(program: Program) {
    if (!window.confirm('Delete this program and its scope entries?')) return;
    try {
      const { error: deleteError } = await supabase.from('bb_programs').delete().eq('id', program.id);
      if (deleteError) throw deleteError;
      setSelected(null); setScope([]); await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to delete program.'); }
  }

  async function removeAsset(id: string) {
    try {
      const { error: deleteError } = await supabase.from('bb_program_scope').delete().eq('id', id);
      if (deleteError) throw deleteError;
      if (selected) await loadScope(selected);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to remove scope entry.'); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">DISCLOSURE PROGRAMS</span><h2>Bug bounty programs</h2></div><button className="secondary-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14} /> Refresh</button></div>
      <div className="surface migration-warning"><span>!</span><div><strong>Scope accuracy matters</strong><p>Only publish programmes you are authorised to represent. Entries are user-submitted and are not independently verified by BLACKGLASS. Active out-of-scope domains are checked by the backend before a scan target is recorded.</p></div></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      <div className="bug-bounty-layout">
        <div className="surface assessment-form">
          <h3>Create a program</h3>
          <form onSubmit={createProgram}>
            <label>Company<input required maxLength={160} value={form.company_name} onChange={e => setForm({ ...form, company_name: e.target.value })} /></label>
            <label>Program name<input required maxLength={160} value={form.program_name} onChange={e => setForm({ ...form, program_name: e.target.value })} /></label>
            <label>Summary<textarea rows={2} maxLength={2000} value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} /></label>
            <label>Eligibility rules (one per line)<textarea rows={3} value={form.eligibility} onChange={e => setForm({ ...form, eligibility: e.target.value })} /></label>
            <label>Rules of engagement (one per line)<textarea rows={3} value={form.rules} onChange={e => setForm({ ...form, rules: e.target.value })} /></label>
            <label>Required submission information<textarea rows={2} value={form.required} onChange={e => setForm({ ...form, required: e.target.value })} /></label>
            <label>Rewards<textarea rows={2} value={form.rewards} onChange={e => setForm({ ...form, rewards: e.target.value })} /></label>
            <label>Safe-harbor statement<textarea rows={2} value={form.safe_harbor} onChange={e => setForm({ ...form, safe_harbor: e.target.value })} /></label>
            <label>Contact email<input type="email" value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} /></label>
            <button className="submit-button inline-submit" disabled={busy}><Plus size={14} /> Create draft</button>
          </form>
        </div>
        <div className="surface activity-list">
          <div className="panel-heading"><div><h3>Programs</h3></div><span className="muted-label">{programs.length} total</span></div>
          {loading && <p className="activity-empty">Loading programs…</p>}
          {!loading && !programs.length && <p className="activity-empty">No programs created yet.</p>}
          {programs.map(program => <button className="library-entry" type="button" key={program.id} onClick={() => void loadScope(program)}><span><strong>{program.program_name}</strong><small>{program.company_name} · {program.status}</small></span></button>)}
          {selected && <div className="program-scope">
            <div className="settings-row"><strong>{selected.program_name} scope</strong><button className="secondary-button" onClick={() => void removeProgram(selected)} type="button"><Trash2 size={13} /> Delete</button></div>
            <label className="compact-label">Program status<select value={selected.status} onChange={e => void setStatus(selected, e.target.value as 'draft'|'active'|'paused'|'closed')}><option value="draft">Draft</option><option value="active">Active</option><option value="paused">Paused</option><option value="closed">Closed</option></select></label>
            <form className="scope-form" onSubmit={addAsset}>
              <label>Asset type<select value={asset.asset_type} onChange={e => setAsset({ ...asset, asset_type: e.target.value })}><option value="domain">Domain</option><option value="wildcard_domain">Wildcard domain</option><option value="ip">IP address</option><option value="url">URL</option><option value="mobile_app">Mobile app</option><option value="other">Other</option></select></label>
              <label>Asset value<input required value={asset.asset_value} onChange={e => setAsset({ ...asset, asset_value: e.target.value })} placeholder="example.com" /></label>
              <label className="toggle-line"><input type="checkbox" checked={asset.in_scope} onChange={e => setAsset({ ...asset, in_scope: e.target.checked })} /> In scope</label>
              <label>Notes<input value={asset.notes} onChange={e => setAsset({ ...asset, notes: e.target.value })} /></label>
              <button className="secondary-button" disabled={busy}>Add scope</button>
            </form>
            {scope.map(item => <div className="settings-row" key={item.id}><span><strong>{item.asset_value}</strong><small>{item.asset_type} · {item.in_scope ? 'In scope' : 'Out of scope'}</small></span><button className="secondary-button" type="button" onClick={() => void removeAsset(item.id)}><Trash2 size={13} /></button></div>)}
          </div>}
        </div>
      </div>
    </section>
  );
}
