import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from './AuthProvider';

export default function VerifyEmailPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(user?.email ?? new URLSearchParams(location.search).get('email') ?? '');
  const [cooldown, setCooldown] = useState(0);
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

  useEffect(() => {
    if (!email.trim()) { setCooldown(0); return; }
    const key = 'blackglass-verify-resend:' + email.trim().toLowerCase();
    const update = () => {
      try {
        const until = Number(localStorage.getItem(key) || 0);
        setCooldown(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
      } catch { setCooldown(0); }
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [email]);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const emailRedirectTo = window.location.origin + window.location.pathname + '#/verify-email?email=' + encodeURIComponent(email.trim().toLowerCase());
    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo },
    });
    try { localStorage.setItem('blackglass-verify-resend:' + email.trim().toLowerCase(), String(Date.now() + 60_000)); } catch { /* Provider-side rate limits still apply. */ }
    setCooldown(60);
    setBusy(false);
    if (resendError) setError(resendError.message);
    else setNotice('If this address has an unverified account, a new confirmation email has been requested.');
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
      <button className="submit-button" disabled={busy || !email.trim() || cooldown > 0}>{busy ? 'Sending…' : cooldown > 0 ? 'Resend in ' + cooldown + 's' : 'Resend verification email'}</button>
    </form>
    {user && <button className="secondary-button" type="button" onClick={() => void signOut()}>Sign out</button>}
    <p className="auth-copy"><Link to="/login">Return to sign in</Link></p>
  </section></main>;
}
