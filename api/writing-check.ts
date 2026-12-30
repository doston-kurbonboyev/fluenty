import { ApiError, auth, groq, handle, json, quota } from './_lib.js';

type Issue = { type: string; detail: string };
export const POST = handle(async (request) => {
  const { db, userId } = await auth(request);
  const body = await request.json().catch(() => ({}));
  const sentence = typeof body.sentence === 'string' ? body.sentence.trim().slice(0, 1200) : '';
  const source = typeof body.source === 'string' ? body.source.slice(0, 1200) : '';
  const level = ['beginner', 'intermediate', 'advanced'].includes(body.level) ? body.level : 'intermediate';
  const exam = body.exam === 'Multilevel' ? 'Multilevel' : 'IELTS';
  if (!sentence) throw new ApiError(400, 'Write a sentence before checking it.');
  await quota(db, 'turn', Number(process.env.DAILY_TURNS ?? 40));
  const out = await groq('/chat/completions', JSON.stringify({
    model: process.env.CHAT_MODEL ?? 'openai/gpt-oss-20b',
    messages: [
      { role: 'system', content: `You are a precise English writing tutor for ${exam} and CEFR learners at ${level} level. Evaluate the learner's English translation of the Uzbek source. Preserve intended meaning. Do not mark acceptable variants as wrong. Distinguish genuine errors from stylistic improvements. Return only valid JSON with keys: correct (boolean), corrected (string), explanation (string, concise), errors (array of {type,detail}), alternatives (array of strings), vocabulary (array of {word,meaning}). If the sentence is accurate, corrected should be the learner's sentence, errors should be empty, and explanation should say briefly why it works. If uncertain about source meaning, mention uncertainty rather than inventing it. Keep feedback educational and specific.` },
      { role: 'user', content: JSON.stringify({ source, learner_sentence: sentence }) },
    ],
    response_format: { type: 'json_object' },
    max_completion_tokens: 700,
    temperature: 0.2,
  }));
  const raw = out.choices?.[0]?.message?.content?.trim();
  if (!raw) throw new ApiError(502, 'The writing checker returned an empty response.');
  let result;
  try { result = JSON.parse(raw); } catch { throw new ApiError(502, 'The writing checker returned an invalid response. Please retry.'); }
  return json({
    correct: Boolean(result.correct),
    corrected: String(result.corrected ?? sentence).slice(0, 1200),
    explanation: String(result.explanation ?? 'Review the suggested sentence.').slice(0, 1200),
    errors: Array.isArray(result.errors) ? result.errors.slice(0, 8).map((x: Issue) => ({ type: String(x.type ?? 'Grammar'), detail: String(x.detail ?? '') })) : [],
    alternatives: Array.isArray(result.alternatives) ? result.alternatives.slice(0, 4).map(String) : [],
    vocabulary: Array.isArray(result.vocabulary) ? result.vocabulary.slice(0, 8).map((x: {word:string;meaning:string}) => ({ word: String(x.word ?? ''), meaning: String(x.meaning ?? '') })) : [],
  });
});
