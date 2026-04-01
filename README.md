# IPL Bet Tracker Clone for Next.js

This folder is a Next.js clone of your current project so frontend and backend run from the same Vercel deployment.

## What is included

- Next.js app router frontend
- Internal API routes under `/api/*`
- Supabase-backed storage for wallets, bets, results, analytics
- Full IPL 2026 schedule
- Free-hosting instructions for Vercel + Supabase

## Project structure

- `app/page.jsx` -> main UI
- `app/api/*` -> backend routes
- `lib/schedule.js` -> full match list
- `lib/analytics.js` -> stats and analytics logic
- `supabase-schema.sql` -> database schema to run in Supabase

## Environment variables

Create `.env.local` from `.env.example`:

```bash
cp .env.example .env.local
```

Set:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Use the Supabase `service_role` key because all writes happen in secure server-side Vercel API routes.

## Run locally

1. Install dependencies:

```bash
npm install
```

2. Start development:

```bash
npm run dev
```

3. Open:

```text
http://localhost:3000
```

## Supabase setup

1. Create a free project at https://supabase.com
2. Open `SQL Editor`
3. Paste the contents of `supabase-schema.sql`
4. Run the SQL
5. Go to `Project Settings -> API`
6. Copy:
   - `Project URL`
   - `service_role` key

## Free Vercel hosting

1. Push this folder to a GitHub repository.
2. Go to https://vercel.com and sign in with GitHub.
3. Click `Add New -> Project`.
4. Import the repository.
5. If this Next.js app is inside a larger repo, set `Root Directory` to `ipl-bet-nextjs-clone`.
6. In `Environment Variables`, add:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
7. Click `Deploy`.

Vercel will detect Next.js automatically. On the free plan this setup works because:

- frontend pages are served by Next.js
- backend API routes are served by Vercel serverless functions
- database is handled by Supabase free tier

## Deploy for free checklist

1. Supabase free project created
2. SQL schema executed
3. GitHub repo created
4. Vercel project connected to repo
5. Vercel env vars added
6. Deploy completed

## Suggested Git commands

```bash
git init
git add .
git commit -m "Add Next.js IPL bet tracker clone"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

## Notes

- This clone keeps the same core features: schedule, match arena, wallet editing, bet add/delete, settle/reopen, analytics, and history.
- The original Flask app is not required for Vercel deployment once you use this Next.js version.
- If you later want login/auth, that should be added separately. Right now this works as a direct tracker app like your current version.
