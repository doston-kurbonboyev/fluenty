export type Turn = { role: 'user' | 'assistant'; content: string };

export function cleanTurns(input: unknown, max = 20): Turn[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((t): t is Turn => !!t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string')
    .slice(-max)
    .map((t) => ({ role: t.role, content: t.content.slice(0, 2000) }));
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const strings = (v: unknown, n: number) =>
  (Array.isArray(v) ? v : []).filter((s): s is string => typeof s === 'string' && !!s).slice(0, n);
const objects = (v: unknown, keys: string[], n: number) =>
  (Array.isArray(v) ? v : [])
    .filter((o) => o && keys.every((k) => typeof o[k] === 'string'))
    .slice(0, n) as Record<string, string>[];

/** Keeps only well-formed items, and corrections that quote something the learner really said. */
export function cleanFeedback(raw: any, learnerLines: string[]) {
  const said = learnerLines.map(norm);
  return {
    strengths: strings(raw?.strengths, 3),
    corrections: objects(raw?.corrections, ['original', 'corrected', 'explanation', 'natural'], 8)
      .filter((c) => norm(c.original) && norm(c.original) !== norm(c.corrected)
        && said.some((l) => ` ${l} `.includes(` ${norm(c.original)} `)))
      .slice(0, 5),
    vocabulary: objects(raw?.vocabulary, ['word', 'meaning', 'example'], 4),
    next_steps: strings(raw?.next_steps, 3),
    level_note: typeof raw?.level_note === 'string' ? raw.level_note : '',
  };
}
