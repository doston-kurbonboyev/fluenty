import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = Boolean(url && key);
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing');

export type Profile = { id: string; display_name: string; level: string; daily_goal_minutes: number; learning_goal: string };
export type Feedback = {
  strengths: string[];
  corrections: { original: string; corrected: string; explanation: string; natural: string }[];
  vocabulary: { word: string; meaning: string; example: string }[];
  next_steps: string[];
  level_note: string;
};
export type Conversation = {
  id: string; title: string; level: string; started_at: string; ended_at: string | null;
  speaking_seconds: number; notes: string; feedback: Feedback | null;
};
