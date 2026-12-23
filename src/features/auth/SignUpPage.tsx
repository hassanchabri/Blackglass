import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

export default function SignUpPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(''); setError('');
    const { error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim(), terms_accepted_at: new Date().toISOString() } },
    });
    setBusy(false);
    if (authError) { setError(authError.message); return; }
    setMessage('Check your email for the account confirmation link.');
  }

  return (
    <main className="auth-layout">
      <form className="surface auth-card" onSubmit={submit}>
        <span className="eyebrow">BLACKGLASS / ACCOUNT</span>
        <h1>Create account</h1>
        <p className="auth-copy">Set up access to your security workspace.</p>
        <label>Full name<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
        <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="new-password" minLength={10} required value={password} onChange={e => setPassword(e.target.value)} /></label>
        <label className="terms-check"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} required /> I agree to the <Link to="/legal/terms">Terms of Service</Link> and <Link to="/legal/privacy">Privacy Policy</Link>.</label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="form-success" role="status">{message}</p>}
        <button className="submit-button" type="submit" disabled={busy || !accepted || password.length < 10 || !/[A-Za-z]/.test(password) || !/\\d/.test(password)}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="auth-copy">Already registered? <Link to="/login">Sign in</Link></p>
      </form>
    </main>
  );
}
