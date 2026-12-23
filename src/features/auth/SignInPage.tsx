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
      <section className="auth-visual" style={{ backgroundImage: `linear-gradient(90deg, rgba(5,10,12,.12), rgba(5,10,12,.58)), url(${import.meta.env.BASE_URL}login-workspace.jpg)` }}>
        <div className="auth-laptop-display" aria-live="polite" aria-label="Live preview of login details">
          <span>BLACKGLASS // SECURE LOGIN</span>
          <p className="laptop-email">{email.trim() || 'awaiting email input...'}</p>
          <p className="laptop-password">{password ? 'PASSWORD: ••••••••' : 'PASSWORD: —'}</p>
          <i />
        </div>
        <div className="auth-visual-copy">
          <span className="eyebrow">BLACKGLASS / SECURITY WORKSPACE</span>
          <h2>Think clearly.<br /><em>Defend responsibly.</em></h2>
          <p>A focused environment for reconnaissance, security learning and authorised assessments.</p>
          <span className="auth-visual-status"><i /> WORKSPACE READY</span>
        </div>
      </section>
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
