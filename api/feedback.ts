import { ApiError, auth, groq, handle, json, quota } from './_lib.js';
import { cleanFeedback } from './_parse.js';
import { feedbackPrompt } from './_prompts.js';

export const POST = handle(async (request) => {
  const { db } = await auth(request);
  const { conversationId } = await request.json().catch(() => ({}));
  if (typeof conversationId !== 'string') throw new ApiError(400, 'Missing conversation.');
  // Row-level security means students can only load their own conversations.
  const { data: convo } = await db.from('conversations').select('level, feedback').eq('id', conversationId).single();
  if (!convo) throw new ApiError(404, 'Conversation not found.');
  if (convo.feedback) return json(convo.feedback);
  const { data: rows } = await db.from('messages').select('role, content').eq('conversation_id', conversationId).order('id');
  const lines = (rows ?? []).filter((r) => r.role === 'user').map((r) => r.content as string);
  if (lines.join(' ').split(/\s+/).filter(Boolean).length < 30)
    throw new ApiError(422, 'Say a little more (at least 30 words) to get useful feedback.');
  await quota(db, 'report', Number(process.env.DAILY_REPORTS ?? 3));
  const out = await groq('/chat/completions', JSON.stringify({
    model: process.env.FEEDBACK_MODEL ?? 'openai/gpt-oss-120b',
    messages: [
      { role: 'system', content: feedbackPrompt(convo.level) },
      { role: 'user', content: lines.map((l, i) => `${i + 1}. ${l}`).join('\n').slice(-9000) },
    ],
    response_format: { type: 'json_object' },
    reasoning_effort: 'low',
    include_reasoning: false,
    max_completion_tokens: 2500,
  }));
  let raw: unknown;
  try { raw = JSON.parse(out.choices[0].message.content); }
  catch { throw new ApiError(502, 'The report could not be read. Please try again.'); }
  const feedback = cleanFeedback(raw, lines);
  await db.from('conversations').update({ feedback }).eq('id', conversationId);
  return json(feedback);
});
