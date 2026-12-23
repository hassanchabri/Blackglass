import { useEffect, useState, type FormEvent } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/AuthProvider';

type Profile = { full_name: string; phone: string | null; company: string | null; email: string };

export default function AccountPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile>({ full_name: '', phone: '', company: '', email: user?.email ?? '' });
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    supabase.from('profiles').select('full_name,phone,company,email').eq('id', user?.id ?? '').maybeSingle()
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError(queryError.message);
        else if (data) setProfile(data as Profile);
      });
    return () => { active = false; };
  }, [user?.id]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const { error: updateError } = await supabase.from('profiles')
      .update({ full_name: profile.full_name.trim(), phone: profile.phone?.trim() || null, company: profile.company?.trim() || null })
      .eq('id', user?.id ?? '');
    setBusy(false);
    if (updateError) setError(updateError.message); else setNotice('Profile updated.');
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) setError(updateError.message);
    else { setPassword(''); setNotice('Password changed successfully.'); }
  }

  async function signOutOtherSessions() {
    setBusy(true); setError(''); setNotice('');
    const { error: sessionError } = await supabase.auth.signOut({ scope: 'others' });
    setBusy(false);
    if (sessionError) setError(sessionError.message); else setNotice('Other sessions have been signed out.');
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">ACCOUNT</span><h2>Profile and security</h2></div><span className="muted-label">{user?.email}</span></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      <form className="surface assessment-form" onSubmit={saveProfile}>
        <h3>Profile details</h3>
        <label>Email address<input type="email" value={profile.email} readOnly /></label>
        <label>Full name<input required maxLength={120} value={profile.full_name} onChange={e => setProfile({ ...profile, full_name: e.target.value })} /></label>
        <div className="form-columns"><label>Phone<input maxLength={20} value={profile.phone ?? ''} onChange={e => setProfile({ ...profile, phone: e.target.value })} /></label><label>Company<input maxLength={120} value={profile.company ?? ''} onChange={e => setProfile({ ...profile, company: e.target.value })} /></label></div>
        <button className="submit-button inline-submit" disabled={busy}><Save size={14} /> Save profile</button>
      </form>
      <form className="surface assessment-form settings-panel" onSubmit={changePassword}>
        <h3>Change password</h3>
        <p className="form-description">Use at least 10 characters and include a letter and a number.</p>
        <label>New password<input type="password" autoComplete="new-password" minLength={10} required value={password} onChange={e => setPassword(e.target.value)} /></label>
        <button className="submit-button inline-submit" disabled={busy || password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)}>Update password</button>
      </form>
      <div className="surface assessment-form settings-panel">
        <h3><ShieldCheck size={16} /> Session security</h3>
        <p className="form-description">Sign out other devices and browsers that currently have access to your account.</p>
        <button className="secondary-button" type="button" disabled={busy} onClick={() => void signOutOtherSessions()}>Sign out other sessions</button>
      </div>
    </section>
  );
}
