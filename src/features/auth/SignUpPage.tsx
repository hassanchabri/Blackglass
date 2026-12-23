import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

export default function SignUpPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(''); setError('');
    const normalizedEmail = email.trim().toLowerCase();
    if (name.trim().length < 2 || name.trim().length > 80) {
      setError('Enter your full name (2 to 80 characters).'); setBusy(false); return;
    }
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Use at least 10 characters, including a letter and a number.'); setBusy(false); return;
    }
    if (password !== confirm) { setError('The passwords do not match.'); setBusy(false); return; }
    if (!accepted) { setError('Accept the Terms of Service and Privacy Policy to continue.'); setBusy(false); return; }

    const emailRedirectTo = window.location.origin + window.location.pathname + '#/verify-email?email=' + encodeURIComponent(normalizedEmail);
    const { data, error: authError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: { full_name: name.trim(), terms_accepted_at: new Date().toISOString() },
        emailRedirectTo,
      },
    });
    if (authError) { setError(authError.message); setBusy(false); return; }
    if (data.session) {
      await supabase.auth.signOut();
      setError('Email confirmation must be enabled in the authentication settings before accounts can use BLACKGLASS.');
      setBusy(false);
      return;
    }
    setMessage('If this address is eligible for registration, a confirmation email will be sent. Check your inbox and spam folder.');
    setBusy(false);
  }

  return (
    <main className="auth-layout">
      <form className="surface auth-card" onSubmit={submit}>
        <span className="eyebrow">BLACKGLASS / ACCOUNT</span>
        <h1>Create account</h1>
        <p className="auth-copy">Set up access to your security workspace.</p>
        <label>Full name<input required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label>
        <label>Email address<input type="email" autoComplete="email" maxLength={254} required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="new-password" minLength={10} required value={password} onChange={e => setPassword(e.target.value)} /><small className="field-hint">At least 10 characters, including a letter and a number.</small></label>
        <label>Confirm password<input type="password" autoComplete="new-password" minLength={10} required value={confirm} onChange={e => setConfirm(e.target.value)} /></label>
        <label className="terms-check"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} required /> I agree to the <Link to="/legal/terms">Terms of Service</Link> and <Link to="/legal/privacy">Privacy Policy</Link>.</label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="form-success" role="status">{message}</p>}
        <button className="submit-button" type="submit" disabled={busy || !accepted || password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password) || password !== confirm}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="auth-copy">Already have an account? <Link to="/login">Sign in</Link></p>
      </form>
    </main>
  );
}
