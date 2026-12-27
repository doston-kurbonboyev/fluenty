import { useState } from 'react';
import { api } from '../lib/api';
import type { Feedback } from '../lib/supabase';

export function Report({ conversationId, initial }: { conversationId: string; initial: Feedback | null }) {
  const [report, setReport] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function generate() {
    setBusy(true); setError('');
    try { setReport(await api<Feedback>('feedback', JSON.stringify({ conversationId }))); }
    catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  if (!report) return (
    <section className="card">
      <h3>Feedback</h3>
      <p className="muted">Grammar and vocabulary notes based on your transcript.</p>
      <button className="btn" onClick={generate} disabled={busy}>{busy ? 'Reading your conversation…' : 'Get feedback'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
  return (
    <section className="card">
      <h3>Your feedback</h3>
      <p className="muted">AI-generated from a speech-to-text transcript, so check anything that looks odd. Pronunciation is not assessed.</p>
      {report.level_note && <p className="note">{report.level_note}</p>}
      {report.strengths.length > 0 && <><h4>Strengths</h4><ul>{report.strengths.map((s) => <li key={s}>{s}</li>)}</ul></>}
      <h4>Corrections</h4>
      {report.corrections.length === 0 && <p>No clear mistakes found this time.</p>}
      {report.corrections.map((c, i) => (
        <div className="fix" key={i}>
          <p><del>{c.original}</del></p><p><ins>{c.corrected}</ins></p>
          <p className="muted">{c.explanation}</p><p>More natural: {c.natural}</p>
        </div>
      ))}
      {report.vocabulary.length > 0 && <><h4>Useful vocabulary</h4><ul>{report.vocabulary.map((v) => <li key={v.word}><strong>{v.word}</strong>: {v.meaning} <em>{v.example}</em></li>)}</ul></>}
      {report.next_steps.length > 0 && <><h4>Next time</h4><ul>{report.next_steps.map((s) => <li key={s}>{s}</li>)}</ul></>}
    </section>
  );
}
