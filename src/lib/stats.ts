type Row = { started_at: string; speaking_seconds: number };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Last 7 days (oldest first), in the student's own time zone. */
export function week(rows: Row[], now = new Date()) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
    const seconds = rows.filter((r) => dayKey(new Date(r.started_at)) === dayKey(d))
      .reduce((s, r) => s + r.speaking_seconds, 0);
    return { label: d.toLocaleDateString('en-GB', { weekday: 'short' }), seconds };
  });
}

/** Consecutive days with speaking, ending today (or yesterday, if today is still empty). */
export function streak(rows: Row[], now = new Date()) {
  const days = new Set(rows.filter((r) => r.speaking_seconds > 0).map((r) => dayKey(new Date(r.started_at))));
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export const minutes = (seconds: number) =>
  seconds === 0 ? '0 min' : seconds < 60 ? '<1 min' : `${Math.round(seconds / 60)} min`;
export const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
