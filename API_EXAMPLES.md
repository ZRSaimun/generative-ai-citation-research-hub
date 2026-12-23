# API examples

The server route is `POST /api/research-runs` and requires `Authorization: Bearer <Supabase access token>`.

```bash
curl -X POST "$API_BASE_URL/api/research-runs" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary @sample-payload.json
```

Successful ingestion returns `{ "id": "…", "hash": "…" }`. Exact duplicate raw text returns HTTP 409. Authenticated JSON export is `GET /api/exports/research-runs.json`.
