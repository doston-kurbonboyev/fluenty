import { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase, configured, type Profile } from './lib/supabase';
import { Logo } from './components/Robot';
import { Landing, AuthPage } from './pages/Public';
import { Home, History, Detail, Progress, Settings } from './pages/Student';
import { Talk } from './pages/Talk';
import { Writing } from './pages/Writing';

const Ctx = createContext<{ profile: Profile; reload: () => Promise<void> } | null>(null);
export const useProfile = () => useContext(Ctx)!;

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const uid = session?.user.id;
  const { key: visit } = useLocation(); // a new visit to Free Talk starts a fresh screen

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') navigate('/profile?reset=1');
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function reload() {
    const { data, error } = await supabase.from('profiles').select('*').single();
    if (error) setError('Could not load your profile. Check that the database script has been run.');
    else { setProfile(data); setError(''); }
  }
  useEffect(() => { setProfile(null); if (uid) void reload(); }, [uid]);

  if (!configured) return <div className="center card"><h1>Setup needed</h1><p>Add your Supabase address and publishable key to <code>.env</code>, then restart. See README.md.</p></div>;
  if (session === undefined) return <p className="center">Loading…</p>;
  if (!session) return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
  if (!profile) return (
    <div className="center"><p>{error || 'Loading…'}</p>
      {error && <><button className="btn" onClick={reload}>Try again</button> <button className="btn ghost" onClick={() => supabase.auth.signOut()}>Sign out</button></>}
    </div>
  );
  return (
    <Ctx.Provider value={{ profile, reload }}>
      <div className="shell">
        <aside>
          <Link to="/"><Logo /></Link>
          <nav>
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/talk">Free Talk</NavLink>
            <NavLink to="/writing">Writing</NavLink>
            <NavLink to="/history">History</NavLink>
            <NavLink to="/progress">Progress</NavLink>
            <NavLink to="/profile">Profile</NavLink>
          </nav>
        </aside>
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/talk" element={<Talk key={visit} />} />
            <Route path="/writing" element={<Writing />} />
            <Route path="/history" element={<History />} />
            <Route path="/history/:id" element={<Detail />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/profile" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </Ctx.Provider>
  );
}
