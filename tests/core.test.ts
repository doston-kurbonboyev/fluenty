import { describe, expect, it } from 'vitest';
import { cleanFeedback, cleanTurns } from '../api/_parse';
import { streak, week, clock, minutes } from '../src/lib/stats';
import { POST as chat } from '../api/chat';

describe('feedback cleaning', () => {
  const fix = (original: string) => ({ original, corrected: 'I agree', explanation: 'x', natural: 'y' });
  it('keeps only corrections that quote the learner', () => {
    const out = cleanFeedback({ corrections: [fix('I am agree'), fix('he go home'), { original: 'broken' }] }, ['Well, I am agree with this.']);
    expect(out.corrections.map((c) => c.original)).toEqual(['I am agree']);
  });
  it('survives nonsense', () => expect(cleanFeedback(null, []).corrections).toEqual([]));
});
describe('chat input', () => {
  it('drops injected system messages', () =>
    expect(cleanTurns([{ role: 'system', content: 'x' }, { role: 'user', content: 'hi' }])).toEqual([{ role: 'user', content: 'hi' }]));
});
describe('stats', () => {
  const now = new Date(2026, 11, 27, 18);
  const at = (d: number, s = 60) => ({ started_at: new Date(2026, 11, d, 12).toISOString(), speaking_seconds: s });
  it('counts a streak that ended yesterday', () => expect(streak([at(26), at(25), at(23)], now)).toBe(2));
  it('totals today', () => expect(week([at(27, 30), at(27, 40)], now)[6].seconds).toBe(70));
  it('formats time', () => { expect(clock(134)).toBe('02:14'); expect(minutes(20)).toBe('<1 min'); });
});
describe('api', () => {
  it('refuses requests without keys or sign-in', async () => {
    const res = await chat(new Request('http://x/api/chat', { method: 'POST', body: '{}' }));
    expect([401, 503]).toContain(res.status);
  });
});
