import { supabase } from './supabase';

export async function api<T>(path: string, body: BodyInit, type = 'application/json'): Promise<T> {
  const { data } = await supabase.auth.getSession();
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': type, Authorization: `Bearer ${data.session?.access_token ?? ''}` },
      body,
    });
  } catch { throw new Error('No connection. Check your internet and try again.'); }
  const out = await res.json().catch(() => null);
  if (!res.ok || !out) throw new Error(out?.error ?? 'The server is unavailable. Please try again.');
  return out as T;
}
