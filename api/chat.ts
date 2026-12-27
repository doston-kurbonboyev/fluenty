import { ApiError, auth, groq, handle, json, quota } from './_lib.js';
import { cleanTurns } from './_parse.js';
import { partnerPrompt } from './_prompts.js';

export const POST = handle(async (request) => {
  const { db, userId } = await auth(request);
  const body = await request.json().catch(() => ({}));
  const { data: profile } = await db.from('profiles').select('level').eq('id', userId).single();
  await quota(db, 'turn', Number(process.env.DAILY_TURNS ?? 40));
  const out = await groq('/chat/completions', JSON.stringify({
    model: process.env.CHAT_MODEL ?? 'openai/gpt-oss-20b',
    messages: [{ role: 'system', content: partnerPrompt(profile?.level ?? 'B1') }, ...cleanTurns(body.messages, 12)],
    reasoning_effort: 'low',
    include_reasoning: false,
    max_completion_tokens: 600,
    temperature: 0.8,
  }));
  const reply = out.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new ApiError(502, 'The AI gave an empty reply. Please try again.');
  return json({ reply });
});
