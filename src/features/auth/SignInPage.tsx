import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

export default function SignInPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <main className="auth-page">
      <header className="auth-topbar">
        <Link className="auth-brand" to="/" aria-label="BLACKGLASS home">
          <span className="auth-brand-mark" aria-hidden="true">⌘</span>
          <span>BLACKGLASS</span>
        </Link>
        <span className="auth-topbar-caption">SECURITY WORKSPACE</span>
      </header>

      <div className="auth-content">
        <form className="surface auth-card auth-card-reference" onSubmit={submit}>
          <div className="auth-card-heading">
            <span className="eyebrow">BLACKGLASS / ACCOUNT ACCESS</span>
            <h1 aria-label="Sign in">Welcome back</h1>
            <p className="auth-copy">Sign in to continue to your workspace.</p>
          </div>

          <label className="auth-field">
            <span>Email address</span>
            <input type="email" autoComplete="email" placeholder="you@example.com" required value={email} onChange={e => setEmail(e.target.value)} />
          </label>

          <label className="auth-field">
            <span>Password</span>
            <span className="auth-password-wrap">
              <input aria-label="Password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" required value={password} onChange={e => setPassword(e.target.value)} />
              <button className="auth-show-password" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
            </span>
          </label>

          <div className="auth-options">
            <span className="auth-session-note"><span className="auth-session-check" aria-hidden="true">✓</span> Secure session</span>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}
          {email.trim() && <p className="auth-verification-link"><Link to={"/verify-email?email=" + encodeURIComponent(email.trim())}>Need a verification email?</Link></p>}

          <button className="submit-button auth-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button>
          <p className="auth-register">New here? <Link to="/signup">Create an account</Link></p>
        </form>

        <section className="auth-workspace-art" aria-label="BLACKGLASS workstation illustration">
          <div className="auth-workspace-scene" style={{ backgroundImage: `linear-gradient(180deg, rgba(8,12,16,.12), rgba(8,12,16,.12)), url(${import.meta.env.BASE_URL}login-workspace.jpg)` }}>
            <div className="auth-scene-motion" aria-hidden="true" />
      </svg>
            <div className="auth-laptop-display" aria-live="polite" aria-label="Live preview of login details">
              <span>BLACKGLASS // SECURE LOGIN</span>
              <p className="laptop-email">{email.trim() || 'awaiting email input...'}</p>
              <p className="laptop-password">{password ? 'PASSWORD: ••••••••' : 'PASSWORD: —'}</p>
              <i />
            </div>
          </div>
        </section>

        <section className="auth-terminal surface" aria-label="Terminal preview">
          <div className="auth-terminal-bar">
            <span className="terminal-dot terminal-dot-red" />
            <span className="terminal-dot terminal-dot-amber" />
            <span className="terminal-dot terminal-dot-green" />
            <span className="auth-terminal-title">blackglass — live scan</span>
          </div>
          <div className="auth-terminal-body">
            <p><span>$</span> blackglass scan start --target app.example.com</p>
            <p className="terminal-muted">[demo] Initialising secure workspace interface...</p>
            <p className="terminal-green">[ ready ] Authentication gateway standing by</p>
            <p className="terminal-cursor-line"><span>$</span> <i /></p>
          </div>
        </section>
      </div>
    </main>
  );
}
