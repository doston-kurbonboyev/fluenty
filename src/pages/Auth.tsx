import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import '@fontsource/bricolage-grotesque/latin-400.css';
import '@fontsource/bricolage-grotesque/latin-600.css';
import '@fontsource/bricolage-grotesque/latin-800.css';
import './auth.css';

// Supabase reports a bad or expired email link in the address. Read it before it can be cleared.
export const linkError = {
  value: new URLSearchParams(location.hash.slice(1)).has('error_description')
    ? 'That email link is invalid or has expired. Enter your email and request a new one.' : '',
};

type Field = 'name' | 'email' | 'password';
type Errors = Partial<Record<Field, string>>;
type Notice = { text: string; bad: boolean };

function friendly(error: { code?: string; status?: number; name?: string; message: string }) {
  if (error.code === 'invalid_credentials') return 'Wrong email or password. Try again, or use "Forgot password?".';
  if (error.code === 'email_not_confirmed') return 'Confirm your email first. Click the link we sent you.';
  if (error.code === 'user_already_exists') return 'That email already has an account. Sign in instead.';
  if (error.status === 429) return 'Too many attempts. Wait a few minutes and try again.';
  if (error.name === 'AuthRetryableFetchError') return 'No connection. Check your internet and try again.';
  return error.message;
}

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const change = () => setMatches(list.matches);
    list.addEventListener('change', change);
    return () => list.removeEventListener('change', change);
  }, [query]);
  return matches;
}

/** Plays the conversation once, then loops the two sitting by the fire. With reduced motion, one still frame. */
function Scene() {
  const wide = useMedia('(min-width: 900px)');
  const still = useMedia('(prefers-reduced-motion: reduce)');
  const size = wide ? 'desktop' : 'mobile';
  const src = `/videos/fluently-${size}-10s.mp4`;
  const [failed, setFailed] = useState('');
  const [idleFor, setIdleFor] = useState(''); // the video whose conversation has finished
  const video = useRef<HTMLVideoElement>(null);
  const loop = useRef<HTMLVideoElement>(null);
  const idle = !still && idleFor === src;
  const lastFrame = (v: HTMLVideoElement) => { v.pause(); v.currentTime = Math.max(0, v.duration - 0.05); };

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = true;
    if (still) { if (v.readyState >= 1) lastFrame(v); }
    else if (!v.ended) v.play().catch(() => {});
  }, [src, still]);

  return (
    <div className="auth-scene">
      {failed !== src && (
        <video key={src} ref={video} src={src} muted playsInline autoPlay={!still} preload="auto"
          aria-label="Two friends chatting in English by a campfire"
          onLoadedMetadata={(e) => { if (still) lastFrame(e.currentTarget); }}
          onEnded={() => {
            const l = loop.current;
            if (still || !l) return;
            l.muted = true;
            l.play().then(() => setIdleFor(src)).catch(() => {}); // if it can't play, keep the last frame
          }}
          onError={() => setFailed(src)} />
      )}
      {failed !== src && !still && (
        <video key={`${size}-idle`} ref={loop} src={`/videos/fluently-${size}-idle.mp4`} muted playsInline loop preload="auto"
          className={idle ? 'auth-idle on' : 'auth-idle'} aria-hidden="true" />
      )}
    </div>
  );
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const register = mode === 'register';
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<Notice | null>(() => (linkError.value ? { text: linkError.value, bad: true } : null));
  const [busy, setBusy] = useState<'' | 'submit' | 'reset'>('');

  useEffect(() => { linkError.value = ''; }, []);
  const shown = useRef(mode);
  useEffect(() => {
    if (shown.current === mode) return;
    shown.current = mode;
    setErrors({}); setNotice(null); setValues((v) => ({ ...v, password: '' }));
  }, [mode]);

  const emailError = () => !values.email.trim() ? 'Enter your email.'
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()) ? 'Enter a valid email, like name@example.com.' : '';

  function show(found: Errors, form: HTMLFormElement) {
    setErrors(found); setNotice(null);
    const first = (['name', 'email', 'password'] as const).find((f) => found[f]);
    if (first) (form.elements.namedItem(first) as HTMLInputElement).focus();
    return !first;
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const found: Errors = {};
    if (register && !values.name.trim()) found.name = 'Enter your name.';
    if (emailError()) found.email = emailError();
    if (!values.password) found.password = 'Enter your password.';
    else if (register && values.password.length < 8) found.password = 'Use at least 8 characters.';
    if (!show(found, e.currentTarget)) return;

    setBusy('submit');
    const email = values.email.trim();
    const { password } = values;
    const { data, error } = register
      ? await supabase.auth.signUp({ email, password, options: { data: { display_name: values.name.trim() }, emailRedirectTo: location.origin } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy('');
    if (error) setNotice({ text: friendly(error), bad: true });
    else if (register && !data.session) setNotice({ text: 'Check your email and click the link to confirm your account.', bad: false });
  }

  async function reset(form: HTMLFormElement) {
    if (!show(emailError() ? { email: emailError() } : {}, form)) return;
    setBusy('reset');
    const { error } = await supabase.auth.resetPasswordForEmail(values.email.trim(), { redirectTo: location.origin });
    setBusy('');
    setNotice(error ? { text: friendly(error), bad: true } : { text: 'If that account exists, a reset link is on its way.', bad: false });
  }

  const field = (id: Field, label: string, type: string, autoComplete: string, maxLength?: number) => (
    <div className="auth-field">
      <label htmlFor={`auth-${id}`}>{label}</label>
      <input id={`auth-${id}`} name={id} type={type} autoComplete={autoComplete} maxLength={maxLength} required
        value={values[id]} aria-invalid={!!errors[id]} aria-describedby={errors[id] ? `auth-${id}-error` : undefined}
        onChange={(e) => { setValues({ ...values, [id]: e.target.value }); setErrors({ ...errors, [id]: undefined }); }} />
      {errors[id] && <span className="auth-error" id={`auth-${id}-error`}>{errors[id]}</span>}
    </div>
  );

  return (
    <div className="auth">
      <Scene />
      <main className="auth-main">
        <div className="auth-tabs" role="group" aria-label="Sign in or sign up">
          <button type="button" aria-pressed={!register} disabled={!!busy} onClick={() => navigate('/login', { replace: true })}>Sign in</button>
          <button type="button" aria-pressed={register} disabled={!!busy} onClick={() => navigate('/register', { replace: true })}>Sign up</button>
        </div>
        <h1>{register ? 'Nice to meet you' : 'Welcome back'}</h1>
        <form onSubmit={submit} noValidate>
          {register && field('name', 'Name', 'text', 'name', 60)}
          {field('email', 'Email', 'email', 'email')}
          {field('password', 'Password', 'password', register ? 'new-password' : 'current-password')}
          <button className="auth-go" disabled={!!busy}>
            {busy === 'submit' ? (register ? 'Creating account…' : 'Signing in…') : register ? 'Create account' : 'Sign in'}
          </button>
          <p className={`auth-notice${notice?.bad ? ' bad' : ''}`} role="status">{notice?.text}</p>
          {!register && (
            <button type="button" className="auth-forgot" disabled={!!busy} onClick={(e) => reset(e.currentTarget.form!)}>
              {busy === 'reset' ? 'Sending…' : 'Forgot password?'}
            </button>
          )}
        </form>
      </main>
    </div>
  );
}
