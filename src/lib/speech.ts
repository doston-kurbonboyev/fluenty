export type Recorder = { stop: () => Promise<Blob>; cancel: () => void };

/** Records the microphone and reports its loudness (0-1) so the mouth can react to the real voice. */
export async function record(onLevel: (n: number) => void): Promise<Recorder> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
    throw new Error('This browser cannot record audio. You can type instead.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    .catch(() => { throw new Error('Microphone access was blocked. Allow it in your browser, or type instead.'); });
  const ctx = new AudioContext();
  await ctx.resume();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  let frame = 0;
  const tick = () => {
    analyser.getByteTimeDomainData(data);
    const rms = Math.sqrt(data.reduce((s, v) => s + ((v - 128) / 128) ** 2, 0) / data.length);
    onLevel(Math.min(1, rms * 6));
    frame = requestAnimationFrame(tick);
  };
  tick();
  const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  rec.start();
  const release = () => {
    cancelAnimationFrame(frame); onLevel(0);
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close();
  };
  return {
    stop: () => new Promise((resolve) => {
      rec.onstop = () => { release(); resolve(new Blob(chunks, { type: (rec.mimeType || 'audio/webm').split(';')[0] })); };
      rec.stop();
    }),
    cancel: () => { rec.onstop = null; if (rec.state !== 'inactive') rec.stop(); release(); },
  };
}

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Browsers (notably iPhone) only allow speech after a tap, so call this inside one. */
export function unlockSpeech() { if (canSpeak) speechSynthesis.speak(new SpeechSynthesisUtterance('')); }

export function speak(text: string, level: string, onDone: () => void) {
  if (!canSpeak) return onDone();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-GB';
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
  const voice = voices.find((v) => /natural|google uk|samantha|daniel/i.test(v.name)) ?? voices[0];
  if (voice) u.voice = voice;
  u.rate = level === 'A2' ? 0.85 : level === 'B1' ? 0.92 : 1;
  let done = false;
  const finish = () => { if (!done) { done = true; clearTimeout(guard); onDone(); } };
  // Some browsers never fire "end"; don't leave the screen stuck on "Speaking".
  const guard = setTimeout(finish, 4000 + text.length * 110);
  u.onend = u.onerror = finish;
  speechSynthesis.speak(u);
}
export const hush = () => { if (canSpeak) speechSynthesis.cancel(); };
