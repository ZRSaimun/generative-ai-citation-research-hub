# Data dictionary

| Table | Purpose |
|---|---|
| `prompts` | Frozen benchmark prompt bank; unconfirmed entries remain `Pending confirmation`. |
| `research_runs` | Immutable raw AI responses, collection metadata, URLs/DOIs, protocol status, and SHA-256 hash. |
| `citation_audits` | Reviewer-entered citation verification and claim-support findings. |
| `users` | Application role mapping for authenticated Supabase users. |
| `audit_log` | Append-only operational record of important actions. |
| `correction_records` | Versioned correction statements that preserve the original value and reason. |

`response_text` is the source of truth. No author, date, sample size, citation, DOI, or claim is automatically inferred or corrected.
