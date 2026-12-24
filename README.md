# Generative AI Citation Research Hub

Evidence collection workspace for **“Verify Before You Trust: A Reproducible Benchmark of Citation Accuracy and Claim Support Across Generative AI Research Assistants.”**

Live site: https://zrsaimun.github.io/generative-ai-citation-research-hub/

The hub preserves raw responses and uploaded research files exactly as submitted. It computes SHA-256 receipts, rejects duplicate response hashes, keeps raw records append-only, and stores corrections/audits as separate records.

## Features

- Supabase magic-link authentication with admin, collector, reviewer and viewer roles.
- Premium research dashboard with workspace metrics, search, cloud files and activity views.
- Consistent dark workspace across every page, with a working day/night mode toggle.
- Claude/raw-response upload with original Markdown and JSON metadata file archiving.
- Private Supabase Storage research cloud with numbered files, metadata and SHA-256 hashes.
- Reference-level citation audit workspace for DOI verification and claim support.
- Authenticated JSON, CSV, JSONL, Markdown and citation-audit CSV exports.
- Supabase Edge Function at `https://dcpacwqhhyaslxstxrmp.supabase.co/functions/v1/research-runs` for authenticated ingestion and exports.

## Local setup

1. Copy `.env.example` to `.env` and add the Supabase project URL and publishable key.
2. Run the SQL migrations in `supabase/migrations/` against the project.
3. Install dependencies with `npm install`.
4. Run `npm run dev`.

Never put a service-role key in frontend code. The service role is not required by the browser application or the deployed Edge Function.

## Research rules

Submit each response exactly as received. Do not fabricate results, rewrite the response, correct author names automatically, infer missing samples or turn uncertainty into confirmation. If a login wall, CAPTCHA, payment screen or security warning appears, stop and request human assistance.

## Quality checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm audit --omit=dev --audit-level=high
```

GitHub Actions runs these checks and deploys the static frontend to GitHub Pages. Database migrations and RLS policies are maintained in the `supabase/migrations/` directory.
