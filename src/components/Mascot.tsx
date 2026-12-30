import { forwardRef, useEffect, useRef, useState } from 'react';
import type { Mood } from './Robot';

/** The 3D mascot (public/mascot.html). The drawn robot shows while it loads, and stays if 3D fails. */
export const Mascot = forwardRef<SVGSVGElement, { mood: Mood }>(({ mood }, ref) => {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const state = mood === 'listening' || mood === 'speaking' ? mood : 'idle';
  const post = (message: object) => frame.current?.contentWindow?.postMessage(message, location.origin);

  useEffect(() => { post({ state }); }, [state, status]);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.mascot === 'ready') setStatus('ready');
      if (e.data?.mascot === 'error') setStatus('failed');
    };
    addEventListener('message', onMessage);
    return () => removeEventListener('message', onMessage);
  }, []);
  // Give up if the model or the 3D library never arrives.
  useEffect(() => {
    if (status !== 'loading') return;
    const t = setTimeout(() => setStatus('failed'), 60_000);
    return () => clearTimeout(t);
  }, [status]);
  // Stop drawing while scrolled out of view or in a background tab.
  useEffect(() => {
    let seen = true;
    const send = () => post({ visible: seen && !document.hidden });
    const watcher = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; send(); });
    watcher.observe(box.current!);
    document.addEventListener('visibilitychange', send);
    return () => { watcher.disconnect(); document.removeEventListener('visibilitychange', send); };
  }, [status]);

  return (
    <div ref={box} className={`mascot ${status} mood-${mood}`} data-mood={mood}>
      {status !== 'ready' && <div className="mascot-placeholder" role="img" aria-label={status === 'failed' ? 'Fluently companion unavailable' : 'Loading Fluently companion'} />}
      {status !== 'failed' && (
        <iframe ref={frame} className={`mascot-frame mood-${mood}`} src="/mascot.html#embed" title="Fluently mascot" tabIndex={-1} scrolling="no" onLoad={() => post({ state })} />
      )}
    </div>
  );
});
