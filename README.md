# Generative AI Citation Research Hub

Evidence collection workspace for **“Verify Before You Trust: A Reproducible Benchmark of Citation Accuracy and Claim Support Across Generative AI Research Assistants.”**

The application preserves raw responses exactly as submitted, computes a SHA-256 receipt, rejects duplicate hashes, and keeps corrections in a separate versioned table. It is a Vite/React TypeScript frontend, Supabase PostgreSQL/Auth backend, and optional Vercel serverless API layer.

## Local setup

1. Copy `.env.example` to `.env` and add the Supabase project URL and publishable key. Never put the service-role key in the frontend.
2. Run the SQL migration in `supabase/migrations/20261223230000_initial_schema.sql`.
3. Assign roles in `public.users` after users sign in (`admin`, `collector`, `reviewer`, or `viewer`).
4. Run `npm install`, then `npm run dev`.

The Vercel API requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` only in the server environment. The service key must never be committed.

## Deployment

The source repository is private on GitHub. The frontend build is validated by GitHub Actions and the current private hosted deployment is managed separately at `https://research-evidence-hub.saintblue022.chatgpt.site`. The `/api` functions require a serverless host such as Vercel; configure `VITE_API_BASE_URL` to that host before enabling the API-backed ingestion/export routes in production.

## User guide

Sign in with the magic link, open **Claude upload**, select the prompt code, paste the complete response without editing, add original URLs/DOIs one per line, and submit. The receipt displays the record ID and hash. Use the dashboard to review recent hashes and protocol statuses. Use authenticated API exports for downstream analysis.

## Tests

`npm run typecheck`, `npm run lint`, and `npm run build` are the local quality gates. Database tests should run against a disposable Supabase branch using the migration and must verify RLS, duplicate hashes, append-only triggers, and export authorization before production release.
