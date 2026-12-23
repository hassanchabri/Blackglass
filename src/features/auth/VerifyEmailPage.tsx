import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from './AuthProvider';

export default function VerifyEmailPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (user?.email_confirmed_at) navigate('/workspace', { replace: true }); }, [user?.email_confirmed_at, navigate]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function resend() {
    if (!user?.email) return;
    setBusy(true); setError(''); setNotice('');
    const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: user.email });
    setBusy(false);
    if (resendError) setError(resendError.message);
    else setNotice('A new verification email has been requested.');
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  return <main className="auth-layout"><section className="surface auth-card">
    <span className="eyebrow">BLACKGLASS / ACCOUNT</span><h1>Verify your email</h1>
    <p className="auth-copy">Confirm the address associated with your account before opening the workspace.</p>
    <strong>{user?.email ?? 'Your account email'}</strong>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    <button className="submit-button" disabled={busy || !user?.email} onClick={() => void resend()}>{busy ? 'Sending…' : 'Resend verification email'}</button>
    <button className="secondary-button" type="button" onClick={() => void signOut()}>Sign out</button>
    <p className="auth-copy"><Link to="/login">Return to sign in</Link></p>
  </section></main>;
}
