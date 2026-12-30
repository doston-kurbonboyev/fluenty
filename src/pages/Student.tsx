import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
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

type AvatarDefinition = readonly [string, number, number, string, string];

function AvatarSprite({ avatar, size }: { avatar: AvatarDefinition; size: 'hero' | 'tile' }) {
  const [, column, row, name] = avatar;
  return (
    <span
      className={size === 'hero' ? 'avatar-sprite avatar-sprite-hero' : 'avatar-option-art avatar-sprite'}
      style={{ '--avatar-col': column, '--avatar-row': row } as CSSProperties}
      role="img"
      aria-label={name}
    >
      <img src="https://cdn.creativeclaw.co/u/68840ffe/images/85057201-ed54-428e-bd87-248b1de18025.webp" alt="" draggable={false} />
    </span>
  );
}

export function Settings() {
  const { profile, reload } = useProfile();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'overview' | 'settings' | 'achievements'>(() => params.get('reset') ? 'settings' : 'overview');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [avatarId, setAvatarId] = useState(() => { try { return localStorage.getItem('fluently-avatar-' + profile.id) || 'avatar-01'; } catch { return 'avatar-01'; } });
  // Coordinates map directly to the supplied 6-column × 5-row transparent character atlas.
  const avatars = [
    ['avatar-01',0,0,'The Listener','mint'],['avatar-02',1,0,'The Scholar','blue'],['avatar-03',2,0,'The Coder','violet'],['avatar-04',3,0,'The Explorer','sky'],['avatar-05',4,0,'The Fox','orange'],['avatar-06',5,0,'The Dragon','lime'],
    ['avatar-07',0,1,'The Wise Owl','amber'],['avatar-08',1,1,'The Robot','silver'],['avatar-09',2,1,'The Penguin','ice'],['avatar-10',3,1,'The Cat','rose'],['avatar-11',4,1,'The Golden','honey'],['avatar-12',5,1,'The Cactus','green'],
    ['avatar-13',0,2,'The Koala','grey'],['avatar-14',1,2,'The Panda','mono'],['avatar-15',2,2,'The Gecko','teal'],['avatar-16',3,2,'The Artist','pink'],['avatar-17',4,2,'The Mentor','peach'],['avatar-18',5,2,'The Adventurer','navy'],
    ['avatar-19',0,3,'The Wizard','purple'],['avatar-20',1,3,'The Dreamer','lavender'],['avatar-21',2,3,'The Unicorn','rainbow'],['avatar-22',3,3,'The Frog','emerald'],['avatar-23',4,3,'The Bear','cocoa'],['avatar-24',5,3,'The Monkey','gold'],
    ['avatar-25',0,4,'The Star','sun'],['avatar-26',1,4,'The Sprout','leaf'],['avatar-27',2,4,'The Gamer','neon'],['avatar-28',3,4,'The Butterfly','aqua'],['avatar-29',4,4,'The Lion','amber'],['avatar-30',5,4,'The Octopus','coral'],
  ] as const;
  const selectedAvatar = avatars.find(([id]) => id === avatarId) || avatars[0];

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
  function chooseAvatar(id: string) { setAvatarId(id); try { localStorage.setItem('fluently-avatar-' + profile.id, id); } catch { /* storage may be unavailable */ } setAvatarPickerOpen(false); }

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
        <div className="profile-hero-orbit" aria-hidden="true" />
        <div className="profile-avatar-wrap">
          <button type="button" className={"profile-avatar profile-avatar-sticker sticker-" + selectedAvatar[4]} onClick={() => setAvatarPickerOpen(true)} aria-label="Choose profile avatar"><AvatarSprite avatar={selectedAvatar} size="hero" /><small>EDIT</small></button>
          <span className="profile-avatar-status" title="Your Fluently profile" />
        </div>
        <div className="profile-identity">
          <span className="profile-level-pill"><span /> {profile.level} · {levelNames[profile.level] || 'English learner'}</span>
          <h1>{profile.display_name || 'Your profile'}</h1>
          <p>Every conversation brings you closer to fluency.</p>
          <div className="profile-hero-meta"><span>FLUENTLY LEARNER</span><span className="profile-meta-dot" /><span>PERSONAL LEARNING SPACE</span></div>
        </div>
        <button type="button" className="profile-avatar-change" onClick={() => setAvatarPickerOpen(true)}>✦ Choose avatar</button>
        <div className="profile-hero-action">
          <button className="profile-edit-hero" type="button" onClick={() => { setTab('settings'); setMessage(''); }}>Edit profile <span aria-hidden="true">↗</span></button>
        </div>
        <div className="profile-mountain profile-mountain-back" aria-hidden="true" />
        <div className="profile-mountain profile-mountain-front" aria-hidden="true" />
      </section>


      {avatarPickerOpen && <div className="avatar-modal-backdrop" role="presentation" onClick={() => setAvatarPickerOpen(false)}><section className="avatar-modal" role="dialog" aria-modal="true" aria-labelledby="avatar-modal-title" onClick={(event) => event.stopPropagation()}><div className="avatar-modal-head"><div><span className="profile-overline">MAKE IT YOURS</span><h2 id="avatar-modal-title">Choose your avatar</h2><p>Pick a little character that represents you.</p></div><button type="button" className="avatar-close" onClick={() => setAvatarPickerOpen(false)} aria-label="Close avatar picker">×</button></div><div className="avatar-grid">{avatars.map((avatar) => { const [id, , , name, tone] = avatar; return <button type="button" key={id} className={"avatar-option sticker-" + tone + (avatarId === id ? " selected" : "")} onClick={() => chooseAvatar(id)} aria-pressed={avatarId === id}><AvatarSprite avatar={avatar} size="tile" /><small>{name}</small>{avatarId === id && <i>✓</i>}</button>; })}</div><p className="avatar-modal-foot">30 sticker-style characters · Your choice is saved on this device.</p></section></div>}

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
