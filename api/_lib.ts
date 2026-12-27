import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const GROQ = 'https://api.groq.com/openai/v1';

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Checks the sign-in token and returns a database client limited to that student. */
export async function auth(request: Request): Promise<{ db: SupabaseClient; userId: string }> {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !process.env.GROQ_API_KEY) throw new ApiError(503, 'The server is not configured yet.');
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) throw new ApiError(401, 'Please sign in.');
  const db = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, 'Your session expired. Please sign in again.');
  return { db, userId: data.user.id };
}

export async function quota(db: SupabaseClient, kind: string, limit: number) {
  const { data, error } = await db.rpc('consume_quota', { p_kind: kind, p_limit: limit });
  if (error) throw new ApiError(500, 'Could not check your daily limit.');
  if (!data) throw new ApiError(429, "You've reached today's free limit. It resets at midnight UTC.");
}

export async function groq(path: string, body: BodyInit, isJson = true) {
  const res = await fetch(GROQ + path, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    },
    body,
    signal: AbortSignal.timeout(45_000),
  }).catch(() => { throw new ApiError(502, 'The AI service did not respond. Please try again.'); });
  if (res.status === 429) throw new ApiError(429, 'The free AI service is busy. Wait a minute and try again.');
  if (!res.ok) {
    console.error('Groq error', res.status, await res.text());
    throw new ApiError(502, 'The AI service is unavailable right now.');
  }
  return res.json();
}

export const handle = (fn: (r: Request) => Promise<Response>) => async (r: Request) => {
  try { return await fn(r); }
  catch (e) {
    if (e instanceof ApiError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Something went wrong.' }, 500);
  }
};
