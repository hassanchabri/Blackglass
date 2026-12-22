import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

export default function SignUpPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(''); setError('');
    const { error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() } },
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
        <label>Password<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="form-success" role="status">{message}</p>}
        <button className="submit-button" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="auth-copy">Already registered? <Link to="/login">Sign in</Link></p>
      </form>
    </main>
  );
}
