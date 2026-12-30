import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Logo } from '../components/Robot';
import { Mascot } from '../components/Mascot';

export function Landing() {
  return (
    <div className="landing">
      <header><Logo /><Link className="btn ghost" to="/login">Log in</Link></header>
      <section className="hero">
        <div>
          <h1>Speak naturally.<br /><em>Grow fluently.</em></h1>
          <p>Have real spoken conversations in English with an AI partner that adapts to your level, from A2 to C2.</p>
          <Link className="btn" to="/register">Start speaking</Link>
          <p className="muted">Free to use, with daily limits so everyone gets a turn.</p>
        </div>
        <Mascot mood="idle" />
      </section>
      <section className="grid three">
        <article className="card"><h3>Talk about anything</h3><p>Football, films, science or your day. The conversation follows you.</p></article>
        <article className="card"><h3>No interruptions</h3><p>Speak first. See corrections after you finish.</p></article>
        <article className="card"><h3>See your practice</h3><p>Your speaking time and past conversations are saved.</p></article>
      </section>
    </div>
  );
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const register = mode === 'register';

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMessage('');
    const form = new FormData(e.currentTarget);
    const password = String(form.get('password'));
    const { data, error } = register
      ? await supabase.auth.signUp({ email, password, options: { data: { display_name: String(form.get('name')) }, emailRedirectTo: location.origin } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMessage(error.message);
    else if (register && !data.session) setMessage('Check your email and click the link to confirm your account.');
  }
  async function reset() {
    if (!email) return setMessage('Type your email first.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
    setMessage(error ? error.message : 'If that account exists, a reset link is on its way.');
  }

  return (
    <div className="center">
      <Link to="/"><Logo /></Link>
      <form className="card form" onSubmit={submit} key={mode}>
        <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
        {register && <label>Name<input name="name" required maxLength={60} autoComplete="name" /></label>}
        <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required minLength={8} autoComplete={register ? 'new-password' : 'current-password'} /></label>
        <button className="btn" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Log in'}</button>
        {!register && <button type="button" className="link" onClick={reset}>Forgot password?</button>}
        {message && <p role="status">{message}</p>}
        <p>{register ? <>Have an account? <Link to="/login">Log in</Link></> : <>New here? <Link to="/register">Create an account</Link></>}</p>
      </form>
    </div>
  );
}
