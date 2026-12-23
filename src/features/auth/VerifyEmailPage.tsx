import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from './AuthProvider';

export default function VerifyEmailPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(user?.email ?? new URLSearchParams(location.search).get('email') ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (user?.email_confirmed_at) navigate('/workspace', { replace: true });
  }, [user?.email_confirmed_at, navigate]);

  useEffect(() => {
    const requestedEmail = new URLSearchParams(location.search).get('email');
    if (requestedEmail) setEmail(requestedEmail);
    else if (user?.email) setEmail(user.email);
  }, [location.search, user?.email]);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
    setBusy(false);
    if (resendError) setError(resendError.message);
    else setNotice('If this address has an unverified account, a new verification email has been requested.');
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  return <main className="auth-layout"><section className="surface auth-card">
    <span className="eyebrow">BLACKGLASS / ACCOUNT</span><h1>Verify your email</h1>
    <p className="auth-copy">Confirm the address associated with your account before opening the workspace.</p>
    <form onSubmit={resend}>
      <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      <button className="submit-button" disabled={busy || !email.trim()}>{busy ? 'Sending…' : 'Resend verification email'}</button>
    </form>
    {user && <button className="secondary-button" type="button" onClick={() => void signOut()}>Sign out</button>}
    <p className="auth-copy"><Link to="/login">Return to sign in</Link></p>
  </section></main>;
}
