# Fluently: Phase 1

## Set up (once)
1. **Database.** With the Supabase GitHub integration ("Deploy to production" on, working directory `.`), files in `supabase/migrations` are applied when you push. Otherwise paste `supabase/migrations/20261227141600_init.sql` into the SQL Editor and press Run.
2. **Keys.** Copy `.env.example` to `.env` and fill in:
   - Supabase project URL and publishable key (Project Settings > API keys)
   - Your Groq API key (console.groq.com/keys). Keep it secret.
3. **Run.** Install Node.js 22 or newer, then in this folder: `npm install`, then `npm run dev`. Open the address it prints.

## Put it online (Vercel free plan)
1. Upload this folder to a GitHub repository (`.env` is excluded automatically).
2. On vercel.com choose "Add New > Project" and import it.
3. Add the three values from `.env` under Environment Variables, then Deploy.
4. In Supabase > Authentication > URL Configuration, set Site URL and a Redirect URL to your new address.

## Before inviting students
- **Groq limits are shared by everyone using your key.** Check yours at console.groq.com/settings/limits and adjust `DAILY_TURNS` and `DAILY_REPORTS`.
- **Email.** Supabase's built-in email sender is for testing only. Connect your own email (SMTP) for real sign-ups.
- **Vercel's free plan is for non-commercial use.**
- Students' speech is sent to Groq for transcription. Tell them, and get permission for under-18s.

## How it behaves
- Tap the microphone, speak (up to 90 seconds), tap again to send.
- The AI voice is the browser's own, so it differs between devices. The mouth animates while it talks but is not matched sound by sound.
- While you speak, the mouth follows your real microphone level.
- Audio is not saved; transcripts, notes and feedback are.
- Daily limits reset at midnight UTC (05:00 in Tashkent).

## Not built yet
Guided Practice and IELTS (Phase 2), recordings, pronunciation feedback, the learning library (Phase 4), long-term weakness tracking (Phase 5).
