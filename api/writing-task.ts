import { ApiError, auth, groq, handle, json, quota } from './_lib.js';

type Mode = 'translate'|'paragraph'|'task1'|'task2';
type Level = 'intermediate'|'advanced'|'c2';
const modes: Mode[] = ['translate','paragraph','task1','task2'];
const levels: Level[] = ['intermediate','advanced','c2'];

export const POST = handle(async (request) => {
  const { db } = await auth(request);
  const body = await request.json().catch(() => ({}));
  const mode: Mode = modes.includes(body.mode as Mode) ? body.mode as Mode : 'translate';
  const level: Level = levels.includes(body.level as Level) ? body.level as Level : 'intermediate';
  const completed = Math.max(0, Math.min(30, Number(body.completed) || 0));
  const weaknesses = Array.isArray(body.weaknesses)
    ? body.weaknesses.filter((x: unknown): x is string => typeof x === 'string').slice(0, 8)
    : [];
  const personalised = completed >= 3 && weaknesses.length > 0;
  await quota(db, 'turn', Number(process.env.DAILY_TURNS ?? 40));

  const levelGuide = {
    intermediate: 'B1-B2: clear everyday-academic language, manageable sentence complexity.',
    advanced: 'C1: nuanced arguments, flexible complex structures and precise vocabulary.',
    c2: 'C2: sophisticated reasoning, subtle distinctions, idiomatic precision without artificial complexity.'
  };
  const modeGuide = {
    translate: 'Create one natural Uzbek sentence for the learner to translate into English. Include a meaningful grammar target appropriate to the level. Return sourceText in Uzbek.',
    paragraph: 'Create a specific, engaging paragraph-writing prompt. It must tell the learner exactly what position, explanation or example to develop. Do not merely name a broad topic. Include 3-4 concise idea prompts, not a model answer.',
    task1: 'Create an IELTS Academic Writing Task 1 data task. Return a concise task prompt and a small internally consistent chart dataset (3-6 categories or years, values and unit). Choose bar, line, pie or table. Data must be plausible and sufficiently clear to compare. Set chartType, chartTitle, chartLabels, chartValues and chartUnit. chartValues must be numbers.',
    task2: 'Create a realistic IELTS Writing Task 2 question with a clear task instruction (agree/disagree, discuss both views, advantages/disadvantages, causes/solutions or two-part question). Avoid generic filler and make the question answerable.'
  };
  const system = `You are Fluenty, a rigorous but encouraging English writing teacher. Generate exactly one fresh writing exercise. Learner level: ${levelGuide[level]}. Activity: ${mode}. ${modeGuide[mode]}
Return ONLY valid JSON with keys: title, prompt, sourceText, ideaPrompts (array of strings), grammarFocus, phraseSuggestions (array of {phrase, meaning, use}), chartType, chartTitle, chartLabels (array of strings), chartValues (array of numbers), chartUnit, personalised (boolean), coachingNote.
Do not include an answer or model essay. Suggestions must be relevant and optional, never tell learners to force phrases into writing. For translation, sourceText must be Uzbek and prompt should briefly instruct translation. For other modes sourceText may be empty. Keep prompt specific and age-neutral. Avoid repeating common generic prompts. Set personalised to ${personalised ? 'true' : 'false'}.`;
  const user = {
    mode, level, completedInThisMode: completed,
    observedWeaknesses: personalised ? weaknesses : [],
    instruction: personalised
      ? 'This learner has completed at least three practices. Tailor this exercise to the observed weaknesses, while keeping the task interesting and not overfitting to one error.'
      : 'This is still general practice. Do not diagnose or personalise yet; provide a balanced level-appropriate exercise.'
  };
  const out = await groq('/chat/completions', JSON.stringify({
    model: process.env.CHAT_MODEL ?? 'openai/gpt-oss-20b',
    messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(user) }],
    response_format: { type: 'json_object' }, max_completion_tokens: 1000, temperature: 0.85
  }));
  const raw = out.choices?.[0]?.message?.content?.trim();
  if (!raw) throw new ApiError(502, 'Fluenty could not generate a writing task. Please try again.');
  let task;
  try { task = JSON.parse(raw); } catch { throw new ApiError(502, 'The generated task was not valid. Please try again.'); }
  if (mode === 'translate' && typeof task.sourceText !== 'string') throw new ApiError(502, 'The translation task was incomplete.');
  if (mode !== 'translate' && typeof task.prompt !== 'string') throw new ApiError(502, 'The writing prompt was incomplete.');
  return json({
    title: String(task.title ?? 'Your writing challenge').slice(0, 160),
    prompt: String(task.prompt ?? '').slice(0, 1600),
    sourceText: String(task.sourceText ?? '').slice(0, 1200),
    ideaPrompts: Array.isArray(task.ideaPrompts) ? task.ideaPrompts.slice(0, 5).map(String) : [],
    grammarFocus: String(task.grammarFocus ?? '').slice(0, 300),
    phraseSuggestions: Array.isArray(task.phraseSuggestions) ? task.phraseSuggestions.slice(0, 5) : [],
    chartType: String(task.chartType ?? 'bar'),
    chartTitle: String(task.chartTitle ?? '').slice(0, 200),
    chartLabels: Array.isArray(task.chartLabels) ? task.chartLabels.slice(0, 6).map(String) : [],
    chartValues: Array.isArray(task.chartValues) ? task.chartValues.slice(0, 6).map(Number).filter(Number.isFinite) : [],
    chartUnit: String(task.chartUnit ?? '').slice(0, 80),
    personalised: Boolean(task.personalised),
    coachingNote: String(task.coachingNote ?? '').slice(0, 500)
  });
});
