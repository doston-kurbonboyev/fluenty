import { Link } from 'react-router-dom';
import { Logo } from '../components/Robot';
import { Robot } from '../components/Robot';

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
        <div className="landing-mascot" aria-label="Fluently AI companion"><Robot mood="idle" /></div>
      </section>
      <section className="grid three">
        <article className="card"><h3>Talk about anything</h3><p>Football, films, science or your day. The conversation follows you.</p></article>
        <article className="card"><h3>No interruptions</h3><p>Speak first. See corrections after you finish.</p></article>
        <article className="card"><h3>See your practice</h3><p>Your speaking time and past conversations are saved.</p></article>
      </section>
    </div>
  );
}
