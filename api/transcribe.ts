import { ApiError, auth, groq, handle, json, quota } from './_lib.js';

const TYPES: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'mp4', 'audio/ogg': 'ogg', 'audio/wav': 'wav' };

export const POST = handle(async (request) => {
  const { db } = await auth(request);
  const type = (request.headers.get('content-type') ?? '').split(';')[0];
  const ext = TYPES[type];
  if (!ext) throw new ApiError(415, 'This audio format is not supported.');
  const audio = await request.arrayBuffer();
  if (audio.byteLength < 1000) throw new ApiError(400, 'The recording was empty.');
  if (audio.byteLength > 4_000_000) throw new ApiError(413, 'That answer was too long. Try a shorter one.');
  await quota(db, 'transcribe', Number(process.env.DAILY_TURNS ?? 40));
  const form = new FormData();
  form.append('file', new Blob([audio], { type }), `speech.${ext}`);
  form.append('model', process.env.STT_MODEL ?? 'whisper-large-v3-turbo');
  form.append('language', 'en');
  form.append('temperature', '0');
  // Nudges the model to keep a learner's mistakes and fillers instead of tidying them.
  form.append('prompt', 'Um, yesterday I go to, er, the market. I am agree with him.');
  const out = await groq('/audio/transcriptions', form, false);
  return json({ text: String(out.text ?? '').trim() });
});
