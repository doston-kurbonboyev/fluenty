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
  const goalSeconds = Math.max(60, profile.daily_goal_minutes * 60);
  const goalPercent = Math.min(100, Math.round((today / goalSeconds) * 100));
  const greeting = profile.display_name ? `Hello, ${profile.display_name}` : 'Hello';

  return (
    <div className="home-dashboard">
      <section className="home-welcome">
        <div className="home-welcome-copy">
          <span className="home-eyebrow">YOUR ENGLISH SPACE</span>
          <h1>{greeting}</h1>
          <p className="home-level">Your level: <strong>{profile.level}</strong> <Link to="/profile">change</Link></p>
          <p className="home-welcome-note">A little practice today moves you closer to fluency.</p>
          <Link className="home-primary-action" to="/talk"><span aria-hidden="true">◉</span> Start speaking <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="home-mascot-stage"><span className="home-mascot-glow" aria-hidden="true" /><Mascot mood="idle" /></div>
        <div className="home-welcome-orbit home-orbit-one" aria-hidden="true" />
        <div className="home-welcome-orbit home-orbit-two" aria-hidden="true" />
      </section>

      <section className="home-section">
        <div className="home-section-heading"><div><span className="home-section-kicker">KEEP MOVING FORWARD</span><h2>Your practice</h2></div></div>
        <div className="home-practice-grid">
          <Link className="home-practice-card home-practice-featured" to="/talk">
            <span className="home-practice-icon" aria-hidden="true">◉</span>
            <span className="home-practice-copy"><strong>Free Talk</strong><small>Talk about anything you like.</small></span>
            <span className="home-card-arrow" aria-hidden="true">↗</span>
          </Link>
          <div className="home-practice-card home-practice-coming">
            <span className="home-practice-icon" aria-hidden="true">✧</span>
            <span className="home-practice-copy"><strong>Guided Practice</strong><small>General English and IELTS. Coming in the next version.</small></span>
            <span className="home-coming-tag">COMING SOON</span>
          </div>
        </div>
      </section>

      <section className="home-focus-grid">
        <Link className="home-focus-card home-topic-card" to={`/talk?topic=${encodeURIComponent(topic)}`}>
          <div className="home-focus-top"><span className="home-focus-icon" aria-hidden="true">✦</span><span className="home-focus-label">TODAY'S TOPIC</span><span className="home-card-arrow" aria-hidden="true">↗</span></div>
          <h2>{topic}</h2>
          <p>Today's topic</p>
        </Link>
        <section className="home-focus-card home-goal-card">
          <div className="home-focus-top"><span className="home-focus-icon" aria-hidden="true">◎</span><span className="home-focus-label">DAILY SPEAKING GOAL</span></div>
          <div className="home-goal-value"><strong>{minutes(today)}</strong><span>of {profile.daily_goal_minutes} min</span></div>
          <div className="home-goal-track"><span style={{ width: goalPercent + '%' }} /></div>
          <p>{goalPercent >= 100 ? 'Daily goal completed. Great work!' : goalPercent > 0 ? goalPercent + '% completed today.' : 'Your next step starts with one conversation.'}</p>
        </section>
      </section>

      {state ? <section className="home-data-panel">{state}</section> : (
        <section className="home-bottom-grid">
          <div className="home-data-panel home-week-panel">
            <div className="home-panel-heading"><div><span className="home-panel-icon" aria-hidden="true">▥</span><div><span className="home-section-kicker">YOUR CONSISTENCY</span><h2>This week</h2></div></div><Link to="/progress">Full progress ↗</Link></div>
            <Chart rows={rows} />
          </div>
          <div className="home-data-panel home-recent-panel">
            <div className="home-panel-heading"><div><span className="home-panel-icon" aria-hidden="true">◷</span><div><span className="home-section-kicker">PICK UP WHERE YOU LEFT OFF</span><h2>Recent conversations</h2></div></div><Link to="/history">View all ↗</Link></div>
            <List rows={rows.slice(0, 3)} />
          </div>
        </section>
      )}
    </div>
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
  const [tab, setTab] = useState<'overview' | 'settings' | 'achievements'>(() => params.get('reset') ? 'settings' : 'overview');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  const { rows, state } = useConversations();

  const totalSeconds = rows.reduce((sum, row) => sum + row.speaking_seconds, 0);
  const activeSessions = rows.filter((row) => row.speaking_seconds > 0);
  const averageSeconds = activeSessions.length ? totalSeconds / activeSessions.length : 0;
  const currentStreak = streak(rows);
  const todaySeconds = week(rows)[6].seconds;
  const goalSeconds = Math.max(60, profile.daily_goal_minutes * 60);
  const goalPercent = Math.min(100, Math.round((todaySeconds / goalSeconds) * 100));
  const weekly = week(rows);
  const maxWeekly = Math.max(60, ...weekly.map((day) => day.seconds));
  const levelNames: Record<string, string> = {
    A2: 'Pre-intermediate', B1: 'Intermediate', B2: 'Upper-intermediate',
    C1: 'Advanced', C2: 'Proficiency',
  };
  const initials = profile.display_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'F';

  const achievements = [
    { title: 'First conversation', detail: 'Complete your first speaking session.', earned: rows.length >= 1, icon: '✦' },
    { title: 'One hour speaking', detail: 'Accumulate 60 minutes of speaking time.', earned: totalSeconds >= 3600, icon: '◷' },
    { title: '10 conversations', detail: 'Finish 10 speaking sessions.', earned: rows.length >= 10, icon: '◎' },
    { title: 'A full week', detail: 'Build a 7-day speaking streak.', earned: currentStreak >= 7, icon: '✧' },
  ];

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.from('profiles').update({
      display_name: String(f.get('name')).trim(),
      level: String(f.get('level')),
      daily_goal_minutes: Number(f.get('goal')),
      learning_goal: String(f.get('about')).trim(),
    }).eq('id', profile.id);
    if (!error) await reload();
    setMessage(error ? 'Your changes could not be saved. Please try again.' : 'Profile updated successfully.');
    setSaving(false);
  }

  async function password(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordSaving(true);
    const form = e.currentTarget;
    const { error } = await supabase.auth.updateUser({ password: String(new FormData(form).get('password')) });
    setMessage(error ? error.message : 'Password changed successfully.');
    if (!error) form.reset();
    setPasswordSaving(false);
  }

  return (
    <div className="profile-page">
      <section className="profile-hero">
        <div className="profile-avatar-wrap" aria-label="Profile portrait">
          <div className="profile-avatar profile-avatar-static">
            <img className="profile-avatar-image" src="https://cdn.creativeclaw.co/u/68840ffe/images/2241a566-cce5-41f3-b496-86ebb4ba599c.webp" alt="Fluently robot profile character" />
          </div>
          <span className="profile-avatar-status" aria-hidden="true" />
        </div>
        <div className="profile-identity">
          <div className="profile-track-pills" aria-label="Learning programmes"><span className="profile-track-pill">IELTS</span><span className="profile-track-pill">General English</span></div>
          <h1>{profile.display_name || 'Your profile'}</h1>
          <p>Every conversation brings you closer to fluency.</p>
          <div className="profile-hero-meta"><span>FLUENTLY LEARNER</span><span className="profile-meta-dot" /><span>PERSONAL LEARNING SPACE</span></div>
        </div>
        <div className="profile-hero-action">
          <button className="profile-edit-hero" type="button" onClick={() => { setTab('settings'); setMessage(''); }}>Edit profile <span aria-hidden="true">↗</span></button>
        </div>
        <div className="profile-mountain profile-mountain-back" aria-hidden="true" />
        <div className="profile-mountain profile-mountain-front" aria-hidden="true" />
      </section>


      <div className="profile-tabs" role="tablist" aria-label="Profile sections">
        <button type="button" role="tab" aria-selected={tab === 'overview'} className={tab === 'overview' ? 'active' : ''} onClick={() => { setTab('overview'); setMessage(''); }}><span>◫</span> Overview</button>
        <button type="button" role="tab" aria-selected={tab === 'settings'} className={tab === 'settings' ? 'active' : ''} onClick={() => { setTab('settings'); setMessage(''); }}><span>⚙</span> Settings</button>
        <button type="button" role="tab" aria-selected={tab === 'achievements'} className={tab === 'achievements' ? 'active' : ''} onClick={() => { setTab('achievements'); setMessage(''); }}><span>✧</span> Achievements</button>
      </div>

      {message && <p className="profile-status" role="status">{message}</p>}

      {tab === 'overview' && (
        <div className="profile-content">
          {state ? <section className="profile-panel profile-loading">{state}</section> : (
            <>
              <div className="profile-dashboard-grid">
                <section className="profile-panel profile-activity">
                  <div className="profile-panel-heading"><div><span className="profile-heading-icon">⌁</span><h2>Your speaking activity</h2></div><Link to="/progress">Full progress ↗</Link></div>
                  <div className="profile-activity-main">
                    <div className="profile-total-ring" >
                      <div><strong>{minutes(totalSeconds)}</strong><span>total speaking</span></div>
                    </div>
                    <div className="profile-stat-list">
                      <div><span>Conversations</span><strong>{rows.length}</strong></div>
                      <div><span>Average session</span><strong>{minutes(averageSeconds)}</strong></div>
                      <div><span>Current streak</span><strong>{currentStreak} {currentStreak === 1 ? 'day' : 'days'}</strong></div>
                    </div>
                  </div>
                  <div className="profile-activity-foot"><span>Based on your saved speaking sessions</span><span className="profile-live-dot" /> Live data</div>
                </section>

                <section className="profile-panel profile-goal-panel">
                  <div className="profile-panel-heading"><div><span className="profile-heading-icon">◎</span><h2>Daily learning goal</h2></div><button type="button" className="profile-small-edit" onClick={() => setTab('settings')}>Edit goal ↗</button></div>
                  <p className="profile-goal-title">{profile.daily_goal_minutes} minutes of speaking daily</p>
                  <div className="profile-goal-progress"><div><span style={{ width: goalPercent + '%' }} /></div><strong>{minutes(todaySeconds)} <small>/ {profile.daily_goal_minutes} min</small></strong></div>
                  <p className="profile-goal-caption">{goalPercent >= 100 ? 'Daily goal completed. Great work!' : todaySeconds > 0 ? goalPercent + '% completed today. Keep the momentum going.' : 'Your next step starts with one conversation.'}</p>
                  <Link className="profile-goal-cta" to="/talk">Start a conversation <span>→</span></Link>
                </section>

                <section className="profile-panel profile-week-panel">
                  <div className="profile-panel-heading"><div><span className="profile-heading-icon">▥</span><h2>Your week</h2></div><span className="profile-panel-note">Last 7 days</span></div>
                  <div className="profile-week-chart" aria-label="Speaking time for the last seven days">
                    {weekly.map((day, index) => (
                      <div className="profile-week-day" key={day.label + index} title={day.label + ': ' + minutes(day.seconds)}>
                        <strong>{day.seconds ? minutes(day.seconds) : '—'}</strong>
                        <div className="profile-week-track"><span style={{ height: Math.max(day.seconds > 0 ? 7 : 3, (day.seconds / maxWeekly) * 100) + '%' }} /></div>
                        <small>{day.label}</small>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="profile-panel profile-level-panel">
                  <div className="profile-level-art" aria-hidden="true"><div className="profile-level-star">✦</div><span /><i /></div>
                  <div className="profile-level-copy"><span className="profile-overline">CURRENT ENGLISH LEVEL</span><strong>{profile.level}</strong><p>{levelNames[profile.level] || 'English learner'}</p><button type="button" onClick={() => setTab('settings')}>Update level ↗</button></div>
                </section>
              </div>

              <section className="profile-panel profile-about-panel">
                <div className="profile-panel-heading"><div><span className="profile-heading-icon">⌂</span><h2>About your learning</h2></div><button type="button" className="profile-small-edit" onClick={() => setTab('settings')}>Edit details ↗</button></div>
                <div className="profile-about-grid">
                  <div><span className="profile-about-icon">◷</span><div><small>Daily target</small><strong>{profile.daily_goal_minutes} minutes</strong></div></div>
                  <div><span className="profile-about-icon">↗</span><div><small>English level</small><strong>{profile.level} · {levelNames[profile.level] || 'Learner'}</strong></div></div>
                  <div className="profile-about-goal"><span className="profile-about-icon">◎</span><div><small>Learning focus</small><strong>{profile.learning_goal || 'Your learning goal has not been added yet.'}</strong></div></div>
                </div>
              </section>

              <section className="profile-panel profile-recent-panel">
                <div className="profile-panel-heading"><div><span className="profile-heading-icon">◷</span><h2>Recent conversations</h2></div><Link to="/history">View history ↗</Link></div>
                {rows.length ? <ul className="profile-recent-list">{rows.slice(0, 3).map((row) => <li key={row.id}><span className="profile-recent-mark">◌</span><div><Link to={'/history/' + row.id}>{row.title}</Link><small>{new Date(row.started_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · {row.level}</small></div><strong>{minutes(row.speaking_seconds)}</strong></li>)}</ul> : <div className="profile-empty"><span>◌</span><p>Your first conversation will appear here.</p><Link to="/talk">Start speaking →</Link></div>}
              </section>
            </>
          )}
        </div>
      )}

      {tab === 'settings' && (
        <div className="profile-settings-layout">
          <section className="profile-panel profile-settings-intro">
            <div className="settings-intro-top"><span className="profile-overline">YOUR LEARNING IDENTITY</span><span className="settings-live-tag"><i /> ACTIVE</span></div>
            <h2>Make every word count.</h2>
            <p>Your English journey, shaped around your goals and the way you learn.</p>
            <div className="settings-level-stage">
              <div className="settings-level-glow" aria-hidden="true" />
              <div className="settings-level-orbit settings-orbit-one" aria-hidden="true" />
              <div className="settings-level-orbit settings-orbit-two" aria-hidden="true" />
              <div className="settings-level-core"><strong>{profile.level}</strong><span>LEVEL</span></div>
              <div className="settings-level-caption"><span>CURRENT LEVEL</span><strong>{levelNames[profile.level] || 'English learner'}</strong><small>Keep building your fluency.</small></div>
            </div>
            <div className="settings-cefr"><div className="settings-cefr-label"><span>CEFR JOURNEY</span><span>{profile.level} / C2</span></div><div className="settings-cefr-track">{['A2','B1','B2','C1','C2'].map((level) => <span key={level} className={['A2','B1','B2','C1','C2'].indexOf(level) <= ['A2','B1','B2','C1','C2'].indexOf(profile.level) ? 'reached' : ''}>{level}</span>)}</div></div>
            <div className="settings-intro-note"><span>✦</span><p>Small, consistent conversations build lasting confidence.</p></div>
          </section>
          <div className="profile-settings-forms">
            <form className="profile-panel profile-form" onSubmit={save}>
              <div className="profile-panel-heading"><div><span className="profile-heading-icon">✎</span><h2>Learning profile</h2></div></div>
              <label>Display name<input name="name" defaultValue={profile.display_name} maxLength={60} required /></label>
              <label>English level<select name="level" defaultValue={profile.level}>
                {[['A2', 'Pre-intermediate'], ['B1', 'Intermediate'], ['B2', 'Upper-intermediate'], ['C1', 'Advanced'], ['C2', 'Proficiency']].map(([value, label]) => <option key={value} value={value}>{value}: {label}</option>)}
              </select></label>
              <label>Daily speaking goal <span className="profile-input-hint">1–120 minutes</span><input name="goal" type="number" min={1} max={120} required defaultValue={profile.daily_goal_minutes} /></label>
              <label>Learning goal <span className="profile-input-hint">What would you like to achieve?</span><textarea name="about" maxLength={300} defaultValue={profile.learning_goal} placeholder="For example: Speak more naturally and confidently in professional situations." /></label>
              <div className="profile-form-footer"><small>Changes are saved to your Fluently account.</small><button className="btn" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
            </form>
            <form className="profile-panel profile-form" onSubmit={password}>
              <div className="profile-panel-heading"><div><span className="profile-heading-icon">⌑</span><h2>Security</h2></div></div>
              <p className="profile-form-description">Choose a strong password you don't use on other websites.</p>
              <label>New password<input name="password" type="password" minLength={8} required autoComplete="new-password" placeholder="At least 8 characters" /></label>
              <div className="profile-form-footer"><small>Your password is managed securely by Supabase.</small><button className="btn profile-secondary-btn" disabled={passwordSaving}>{passwordSaving ? 'Updating…' : 'Change password'}</button></div>
            </form>
            <section className="profile-panel profile-signout"><div><strong>Sign out of Fluently</strong><p>You'll need to sign in again to access your learning space.</p></div><button type="button" onClick={() => supabase.auth.signOut()}>Log out</button></section>
          </div>
        </div>
      )}

      {tab === 'achievements' && (
        <section className="profile-panel profile-achievements">
          <div className="profile-achievements-heading"><span className="profile-overline">YOUR MILESTONES</span><h2>Progress worth celebrating.</h2><p>Achievements unlock automatically as you practise. No made-up scores — just milestones earned through your sessions.</p></div>
          <div className="profile-achievement-grid">{achievements.map((achievement) => <article className={'profile-achievement ' + (achievement.earned ? 'earned' : 'locked')} key={achievement.title}><span className="profile-achievement-icon">{achievement.icon}</span><div><strong>{achievement.title}</strong><p>{achievement.detail}</p></div><span className="profile-achievement-state">{achievement.earned ? 'Unlocked' : 'In progress'}</span></article>)}</div>
          <div className="profile-achievement-summary"><span>{achievements.filter((item) => item.earned).length} / {achievements.length}</span><div><strong>Milestones unlocked</strong><small>Keep practising to unlock the next one.</small></div></div>
        </section>
      )}
    </div>
  );
}
