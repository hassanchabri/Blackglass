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
            <svg className="auth-operator" viewBox="0 0 600 400" role="img" aria-label="Animated person seated at the workstation typing">
              <defs>
                <linearGradient id="operator-hoodie" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#263641"/><stop offset=".55" stopColor="#111a22"/><stop offset="1" stopColor="#080d13"/></linearGradient>
                <linearGradient id="operator-chair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#26343d"/><stop offset="1" stopColor="#080d12"/></linearGradient>
                <linearGradient id="operator-skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b87955"/><stop offset="1" stopColor="#70432f"/></linearGradient>
              </defs>
              <g className="operator-chair">
                <path d="M213 267 Q205 230 243 221 L354 221 Q395 230 388 276 L408 400 L192 400Z" fill="url(#operator-chair)" stroke="#38515b" strokeWidth="5"/>
                <path d="M235 250 Q300 228 366 250" fill="none" stroke="#42616a" strokeWidth="3" opacity=".65"/>
                <path d="M206 360 L394 360" stroke="#1b3039" strokeWidth="5"/>
              </g>
              <g className="operator-body">
                <path d="M224 191 Q250 170 300 171 Q350 170 376 191 L424 286 Q392 319 300 320 Q208 319 176 286Z" fill="url(#operator-hoodie)" stroke="#314650" strokeWidth="4"/>
                <path d="M255 185 Q300 218 345 185 L365 207 Q300 255 235 207Z" fill="#17232c" stroke="#3b515b" strokeWidth="3"/>
                <path d="M277 204 Q300 218 323 204" fill="none" stroke="#66808a" strokeWidth="3" opacity=".65"/>
                <path d="M300 235 L300 304" stroke="#0a1218" strokeWidth="4"/>
              </g>
              <g className="operator-head">
                <path d="M265 115 Q266 77 300 74 Q339 77 340 119 L333 159 Q323 181 300 182 Q277 181 267 158Z" fill="url(#operator-skin)" stroke="#17232a" strokeWidth="4"/>
                <path d="M261 126 Q246 93 272 69 Q297 48 326 67 Q351 84 341 126 L332 108 Q318 97 305 101 Q282 94 269 119Z" fill="#090d12" stroke="#20313a" strokeWidth="4"/>
                <path d="M271 82 Q300 58 329 83 M267 96 Q294 72 338 93" fill="none" stroke="#263c45" strokeWidth="7" strokeLinecap="round"/>
                <path d="M278 142 Q300 151 322 142" fill="none" stroke="#5a352b" strokeWidth="3" opacity=".7"/>
              </g>
              <g className="operator-arm operator-arm-left">
                <path d="M205 226 Q178 239 164 270 L204 291 Q231 276 253 251 L244 229Z" fill="url(#operator-hoodie)" stroke="#314650" strokeWidth="4"/>
                <path d="M166 270 Q154 281 146 292 Q143 301 153 303 L188 289Z" fill="url(#operator-skin)" stroke="#52372e" strokeWidth="3"/>
                <path d="M151 296 L185 286" stroke="#d59a72" strokeWidth="3" strokeLinecap="round"/>
              </g>
              <g className="operator-arm operator-arm-right">
                <path d="M395 226 Q422 239 436 270 L396 291 Q369 276 347 251 L356 229Z" fill="url(#operator-hoodie)" stroke="#314650" strokeWidth="4"/>
                <path d="M434 270 Q446 281 454 292 Q457 301 447 303 L412 289Z" fill="url(#operator-skin)" stroke="#52372e" strokeWidth="3"/>
                <path d="M449 296 L415 286" stroke="#d59a72" strokeWidth="3" strokeLinecap="round"/>
              </g>
              <g className="operator-typing" fill="none" stroke="#54c9c8" strokeWidth="3" strokeLinecap="round" opacity=".85">
                <path d="M141 311 l-5 7 M153 315 l-2 8 M462 311 l5 7 M450 315 l2 8"/>
              </g>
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
