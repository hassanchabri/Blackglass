import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const redirectTo = window.location.origin + window.location.pathname + '#/reset-password';
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    setBusy(false);
    if (resetError) setError(resetError.message);
    else setNotice('If an account exists for this email, a password reset link will be sent.');
  }

  return <main className="auth-layout"><form className="surface auth-card" onSubmit={submit}>
    <span className="eyebrow">BLACKGLASS / ACCOUNT</span><h1>Reset password</h1>
    <p className="auth-copy">Enter your account email and we will send a reset link.</p>
    <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    <button className="submit-button" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
    <p className="auth-copy"><Link to="/login">Return to sign in</Link></p>
  </form></main>;
}
