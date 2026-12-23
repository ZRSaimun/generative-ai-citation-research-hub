# Security model

- Supabase Row Level Security is enabled on every public table.
- Records require an authenticated Supabase user; collector/admin roles are required for ingestion.
- `research_runs` has a database trigger that rejects updates and deletes. Corrections are separate rows in `correction_records`.
- The unique `immutable_hash` column prevents exact duplicate raw responses.
- Server exports and the serverless ingestion route validate the Supabase bearer token and never expose the service-role key.
- All request fields are validated with Zod. URLs, DOI URLs, timestamps, prompt codes, array sizes, and text sizes are bounded.
- Secrets are excluded by `.gitignore`; `.env.example` contains placeholders only.
- Operational rate limiting should be enabled at the hosting edge (for example Vercel Firewall or an API gateway). CSRF is not applicable to bearer-token API requests; if cookie-authenticated mutation routes are added, add an origin check and CSRF token.

Before launch, set an allow-list for approved users and review Supabase Auth email settings, audit logs, database advisors, and hosting headers.
