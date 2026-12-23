import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

export default function SignInPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (authError) { setError(authError.message); return; }
    navigate('/workspace', { replace: true });
  }

  return (
    <main className="auth-layout">
      <form className="surface auth-card" onSubmit={submit}>
        <span className="eyebrow">BLACKGLASS / ACCOUNT</span>
        <h1>Sign in</h1>
        <p className="auth-copy">Access your security workspace.</p>
        <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {email.trim() && <p className="auth-copy"><Link to={"/verify-email?email=" + encodeURIComponent(email.trim())}>Need a verification email?</Link></p>}
        <button className="submit-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="auth-copy"><Link to="/forgot-password">Forgot password?</Link></p>
        <p className="auth-copy">Need an account? <Link to="/signup">Create one</Link></p>
      </form>
    </main>
  );
}
