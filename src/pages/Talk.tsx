import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { api } from '../lib/api';
import { record, speak, hush, unlockSpeech, canSpeak, type Recorder } from '../lib/speech';
import { clock } from '../lib/stats';
import { Robot, type Mood } from '../components/Robot';
import { ThreeMascot, type MascotHandle } from '../components/ThreeMascot';
import { Report } from '../components/Report';
import { useProfile } from '../App';

type Turn = { role: 'user' | 'assistant'; content: string };
const MAX_ANSWER = 90;
const STATUS: Record<Mood, string> = { idle: 'Your turn: tap the microphone', listening: 'Listening… tap again to send', thinking: 'Thinking…', speaking: 'Speaking…', error: 'Something went wrong' };

export function Talk() {
  const { profile } = useProfile();
  const topic = useSearchParams()[0].get('topic')?.slice(0, 100) ?? '';
  const [phase, setPhase] = useState<'ready' | 'live' | 'done'>('ready');
  const [mood, setMood] = useState<Mood>('idle');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [tab, setTab] = useState<'tips' | 'notes'>('tips');
  const [notes, setNotes] = useState('');
  const [needsRetry, setNeedsRetry] = useState(false);

  // Refs hold values that async steps must read fresh.
  const id = useRef('');
  const history = useRef<Turn[]>([]);
  const recorder = useRef<Recorder | null>(null);
  const recordStart = useRef(0);
  const spoken = useRef(0);
  const limit = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const alive = useRef(true);
  const busy = useRef(false);
  const mutedRef = useRef(false);
  const robot = useRef<MascotHandle>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; clearTimeout(limit.current); recorder.current?.cancel(); hush(); };
  }, []);
  useEffect(() => {
    if (phase !== 'live') return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [turns, mood]);

  const fail = (e: unknown) => { if (alive.current) { setError((e as Error).message); setMood('error'); } };

  async function addTurn(turn: Turn) {
    history.current = [...history.current, turn];
    setTurns(history.current);
    const { error } = await supabase.from('messages').insert({ conversation_id: id.current, ...turn });
    if (error) setError('This line could not be saved. Check your connection.');
  }

  async function reply() {
    setMood('thinking'); setError(''); setNeedsRetry(false);
    try {
      const opener: Turn[] = topic || !history.current.length
        ? [{ role: 'user', content: `(Please start a conversation${topic ? ` about: ${topic}` : ''})` }] : [];
      const { reply } = await api<{ reply: string }>('chat', JSON.stringify({ messages: [...opener, ...history.current].slice(-12) }));
      if (!alive.current) return;
      await addTurn({ role: 'assistant', content: reply });
      if (mutedRef.current || !canSpeak) return setMood('idle');
      setMood('speaking');
      speak(reply, profile.level, () => alive.current && setMood((m) => (m === 'speaking' ? 'idle' : m)));
    } catch (e) { setNeedsRetry(true); fail(e); }
  }

  async function start() {
    if (busy.current) return;
    busy.current = true; unlockSpeech(); setError('');
    const { data, error } = await supabase.from('conversations')
      .insert({ level: profile.level, title: topic || 'Free Talk' }).select('id').single();
    busy.current = false;
    if (error) return setError('Could not start the conversation. Check your connection and try again.');
    id.current = data.id; setPhase('live');
    await reply();
  }

  const setLevel = (n: number) => robot.current?.setLevel(n);

  async function finishRecording() {
    const rec = recorder.current;
    if (!rec) return;
    recorder.current = null; clearTimeout(limit.current);
    setMood('thinking');
    try {
      const blob = await rec.stop();
      const seconds = Math.min(MAX_ANSWER, Math.round((Date.now() - recordStart.current) / 1000));
      const { text } = await api<{ text: string }>('transcribe', blob, blob.type);
      if (!alive.current) return;
      if (!text) throw new Error("I didn't catch that. Try again, a little closer to the microphone.");
      spoken.current += seconds;
      await supabase.from('conversations').update({ speaking_seconds: Math.min(7200, spoken.current) }).eq('id', id.current);
      await addTurn({ role: 'user', content: text });
      await reply();
    } catch (e) { fail(e); }
  }

  async function mic() {
    if (recorder.current) return finishRecording();
    if (busy.current || mood === 'thinking') return;
    busy.current = true; hush(); setError('');
    try {
      const rec = await record(setLevel);
      if (!alive.current) return rec.cancel();
      recorder.current = rec; recordStart.current = Date.now(); setMood('listening');
      limit.current = setTimeout(finishRecording, MAX_ANSWER * 1000);
    } catch (e) { fail(e); }
    finally { busy.current = false; }
  }

  async function type(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem('text') as HTMLInputElement;
    const text = input.value.trim();
    if (!text || mood === 'thinking' || mood === 'listening') return;
    input.value = ''; hush(); setMood('thinking');
    await addTurn({ role: 'user', content: text });
    await reply();
  }

  async function saveNotes() {
    const { error } = await supabase.from('conversations').update({ notes }).eq('id', id.current);
    if (error) setError('Your notes could not be saved.');
  }

  async function finish() {
    alive.current = false; // ignore any reply that is still on its way
    clearTimeout(limit.current); recorder.current?.cancel(); recorder.current = null; hush();
    await supabase.from('conversations').update({ ended_at: new Date().toISOString(), notes }).eq('id', id.current);
    setMood('idle'); setPhase('done');
  }

  function toggleMute() {
    mutedRef.current = !muted; setMuted(!muted);
    if (!muted) { hush(); setMood((m) => (m === 'speaking' ? 'idle' : m)); }
  }

  if (phase === 'done') return (
    <>
      <h1>Conversation saved</h1>
      <p className="muted">{clock(elapsed)} in total, {clock(spoken.current)} of you speaking.</p>
      <Report conversationId={id.current} initial={null} />
      <p><Link to={`/history/${id.current}`}>View transcript</Link> · <Link to="/">Back home</Link></p>
    </>
  );

  if (phase === 'ready') return (
    <section className="card stage ready">
      <h1>Free Talk</h1>
      <p className="muted">{topic ? `Topic: ${topic}` : 'Talk about anything'} · Level {profile.level}</p>
      <div className="mascot-stage"><Robot mood={error ? 'error' : 'idle'} /><ThreeMascot mood={error ? 'error' : 'idle'} compact /></div>
      <button className="btn" onClick={start}>Start conversation</button>
      <p className="muted small">Your audio is sent to Groq to be turned into text and is not stored by Fluently. Transcripts are saved to your account.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );

  return (
    <div className="room">
      <section className="card stage">
        <header>
          <div><h2>Free Talk</h2><span className="muted">{topic || 'Talk about anything'}</span></div>
          <span className="pill">⏱ {clock(elapsed)}</span>
        </header>
        <div className="chat scroll" aria-live="polite">
          {captions && turns.map((t, i) => <p key={i} className={`bubble ${t.role}`}>{t.content}</p>)}
          {mood === 'thinking' && <p className="bubble assistant">• • •</p>}
          <div ref={end} />
        </div>
        <div className="mascot-stage"><Robot mood={mood} /><ThreeMascot ref={robot} mood={mood} /></div>
        <p className="pill status" role="status">{STATUS[mood]}</p>
        {error && <p className="error" role="alert">{error} {needsRetry && <button className="link" onClick={reply}>Try again</button>}</p>}
        <div className="controls">
          <button className="round" onClick={toggleMute} aria-pressed={muted}>{muted ? 'Unmute' : 'Mute'}</button>
          <button className={`round mic ${mood === 'listening' ? 'on' : ''}`} onClick={mic} disabled={mood === 'thinking'} aria-label={mood === 'listening' ? 'Send answer' : 'Start speaking'}>
            {mood === 'listening'
              ? <svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-3-6z" /></svg>
              : <svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M6 11a6 6 0 0012 0M12 17v4" fill="none" stroke="currentColor" strokeWidth="2" /></svg>}
          </button>
          <button className="round end" onClick={finish}>End</button>
        </div>
        <button className="link" onClick={() => setCaptions(!captions)}>{captions ? 'Hide captions' : 'Show captions'}</button>
        <form className="type" onSubmit={type}>
          <input name="text" maxLength={1000} placeholder="Or type your answer" aria-label="Type your answer" />
          <button className="btn ghost" disabled={mood === 'thinking' || mood === 'listening'}>Send</button>
        </form>
      </section>
      <aside className="card panel">
        <div className="tabs">
          <button aria-pressed={tab === 'tips'} onClick={() => setTab('tips')}>Feedback</button>
          <button aria-pressed={tab === 'notes'} onClick={() => setTab('notes')}>Notes</button>
        </div>
        {tab === 'tips'
          ? <><h3>After your conversation</h3><p className="muted">Speak freely. When you press End, you can get grammar corrections, useful vocabulary and next steps.</p></>
          : <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={saveNotes} maxLength={4000} placeholder="Words or ideas to remember" aria-label="Notes" />}
      </aside>
    </div>
  );
}
