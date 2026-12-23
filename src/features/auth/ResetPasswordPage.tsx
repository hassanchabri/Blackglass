import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) setError(updateError.message);
    else { setNotice('Password updated. You can now sign in.'); setTimeout(() => navigate('/login', { replace: true }), 900); }
  }

  return <main className="auth-layout"><form className="surface auth-card" onSubmit={submit}>
    <span className="eyebrow">BLACKGLASS / ACCOUNT</span><h1>Choose a new password</h1>
    <p className="auth-copy">At least 10 characters, including a letter and a number.</p>
    <label>New password<input type="password" autoComplete="new-password" minLength={10} required value={password} onChange={e => setPassword(e.target.value)} /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    <button className="submit-button" disabled={busy || password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)}>{busy ? 'Updating…' : 'Update password'}</button>
    <p className="auth-copy"><Link to="/login">Return to sign in</Link></p>
  </form></main>;
}
