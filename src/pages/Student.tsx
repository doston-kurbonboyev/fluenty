import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { supabase, type Conversation } from '../lib/supabase';
import { week, streak, minutes } from '../lib/stats';
import { topicOfDay } from '../lib/topics';
import { useProfile } from '../App';
import { Report } from '../components/Report';
import { Mascot } from '../components/Mascot';

/** Loads the student's conversations, newest first. */
function useConversations() {
  const [rows, setRows] = useState<Conversation[] | null>(null);
  const [error, setError] = useState('');
  async function load() {
    setError('');
    const { data, error } = await supabase.from('conversations').select('*').order('started_at', { ascending: false }).limit(500);
    if (error) setError('Could not load your conversations.');
    else setRows(data);
  }
  useEffect(() => { void load(); }, []);
  const state = error ? <p className="error">{error} <button className="link" onClick={load}>Try again</button></p>
    : !rows ? <p className="muted">Loading…</p> : null;
  return { rows: rows ?? [], state };
}

function List({ rows }: { rows: Conversation[] }) {
  if (!rows.length) return <p className="muted">No conversations yet. <Link to="/talk">Start your first one.</Link></p>;
  return (
    <ul className="list">
      {rows.map((c) => (
        <li key={c.id}><Link to={`/history/${c.id}`}>
          <strong>{c.title}</strong>
          <span className="muted">{new Date(c.started_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · {c.level} · {minutes(c.speaking_seconds)} speaking</span>
        </Link></li>
      ))}
    </ul>
  );
}

function Chart({ rows }: { rows: Conversation[] }) {
  const days = week(rows);
  const max = Math.max(60, ...days.map((d) => d.seconds));
  return (
    <div className="chart">
      {days.map((d, i) => (
        <div key={i} title={minutes(d.seconds)}><i style={{ height: `${(d.seconds / max) * 80}px` }} /><span>{d.label}</span></div>
      ))}
    </div>
  );
}

export function Home() {
  const { profile } = useProfile();
  const { rows, state } = useConversations();
  const today = week(rows)[6].seconds;
  const topic = topicOfDay(profile.level);
  return (
    <>
      <section className="card welcome">
        <div>
          <h1>Hello{profile.display_name ? `, ${profile.display_name}` : ''}</h1>
          <p className="muted">Your level: {profile.level} · <Link to="/profile">change</Link></p>
          <Link className="btn" to="/talk">Start speaking</Link>
        </div>
        <Mascot mood="idle" />
      </section>
      <div className="grid two">
        <Link className="card tint" to="/talk"><h3>Free Talk →</h3><p>Talk about anything you like.</p></Link>
        <div className="card soon"><h3>Guided Practice</h3><p>General English and IELTS. Coming in the next version.</p></div>
        <Link className="card" to={`/talk?topic=${encodeURIComponent(topic)}`}><small className="muted">Today's topic</small><h3>{topic} →</h3></Link>
        <div className="card">
          <small className="muted">Daily speaking goal</small>
          <h3>{minutes(today)} of {profile.daily_goal_minutes} min</h3>
          <progress max={profile.daily_goal_minutes * 60} value={today} />
        </div>
      </div>
      {state ?? <>
        <section className="card"><h3>This week</h3><Chart rows={rows} /></section>
        <section className="card"><h3>Recent conversations</h3><List rows={rows.slice(0, 3)} /></section>
      </>}
    </>
  );
}

export function History() {
  const { rows, state } = useConversations();
  return <section className="card"><h1>History</h1>{state ?? <List rows={rows} />}</section>;
}

export function Progress() {
  const { rows, state } = useConversations();
  if (state) return state;
  const total = rows.reduce((s, r) => s + r.speaking_seconds, 0);
  const spoken = rows.filter((r) => r.speaking_seconds > 0);
  return (
    <>
      <h1>Progress</h1>
      <div className="grid three">
        {[['Speaking time', minutes(total)], ['Conversations', rows.length], ['Average speaking', minutes(spoken.length ? total / spoken.length : 0)], ['Day streak', streak(rows)]]
          .map(([k, v]) => <div className="card" key={k}><small className="muted">{k}</small><h2>{v}</h2></div>)}
      </div>
      <section className="card"><h3>Last 7 days</h3><Chart rows={rows} /></section>
    </>
  );
}

export function Detail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [convo, setConvo] = useState<Conversation | null>();
  const [messages, setMessages] = useState<{ id: number; role: string; content: string }[]>([]);
  useEffect(() => {
    void Promise.all([
      supabase.from('conversations').select('*').eq('id', id!).maybeSingle(),
      supabase.from('messages').select('id, role, content').eq('conversation_id', id!).order('id'),
    ]).then(([c, m]) => { setConvo(c.data); setMessages(m.data ?? []); });
  }, [id]);
  async function remove() {
    if (!confirm('Delete this conversation and its transcript?')) return;
    const { error } = await supabase.from('conversations').delete().eq('id', id!);
    if (error) alert('Could not delete it. Please try again.'); else navigate('/history');
  }
  if (convo === undefined) return <p className="muted">Loading…</p>;
  if (!convo) return <p>Conversation not found. <Link to="/history">Back to history</Link></p>;
  return (
    <>
      <h1>{convo.title}</h1>
      <Report conversationId={convo.id} initial={convo.feedback} />
      {convo.notes && <section className="card"><h3>Your notes</h3><p className="pre">{convo.notes}</p></section>}
      <section className="card chat">
        {messages.length ? messages.map((m) => <p key={m.id} className={`bubble ${m.role}`}>{m.content}</p>) : <p className="muted">No messages.</p>}
      </section>
      <button className="link danger" onClick={remove}>Delete conversation</button>
    </>
  );
}

export function Settings() {
  const { profile, reload } = useProfile();
  const [params] = useSearchParams();
  const [message, setMessage] = useState('');
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.from('profiles').update({
      display_name: String(f.get('name')), level: String(f.get('level')),
      daily_goal_minutes: Number(f.get('goal')), learning_goal: String(f.get('about')),
    }).eq('id', profile.id);
    if (!error) await reload();
    setMessage(error ? 'Could not save. Please try again.' : 'Saved.');
  }
  async function password(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const { error } = await supabase.auth.updateUser({ password: String(new FormData(form).get('password')) });
    setMessage(error ? error.message : 'Password changed.');
    if (!error) form.reset();
  }
  return (
    <>
      <h1>Profile</h1>
      {message && <p role="status">{message}</p>}
      {params.get('reset') && <p>Choose your new password below.</p>}
      <form className="card form" onSubmit={save}>
        <label>Name<input name="name" defaultValue={profile.display_name} maxLength={60} /></label>
        <label>English level<select name="level" defaultValue={profile.level}>
          {[['A2', 'Pre-intermediate'], ['B1', 'Intermediate'], ['B2', 'Upper-intermediate'], ['C1', 'Advanced'], ['C2', 'Proficiency']].map(([v, l]) => <option key={v} value={v}>{v}: {l}</option>)}
        </select></label>
        <label>Daily goal (minutes of speaking)<input name="goal" type="number" min={1} max={120} required defaultValue={profile.daily_goal_minutes} /></label>
        <label>Learning goal<textarea name="about" maxLength={300} defaultValue={profile.learning_goal} /></label>
        <button className="btn">Save</button>
      </form>
      <form className="card form" onSubmit={password}>
        <label>New password<input name="password" type="password" minLength={8} required autoComplete="new-password" /></label>
        <button className="btn ghost">Change password</button>
      </form>
      <button className="link" onClick={() => supabase.auth.signOut()}>Log out</button>
    </>
  );
}
