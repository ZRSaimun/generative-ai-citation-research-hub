import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const jsonHeaders = { ...cors, "Content-Type": "application/json; charset=utf-8" };
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY")!;

function response(body: unknown, status = 200, headers = jsonHeaders) { return new Response(JSON.stringify(body), { status, headers }); }
function csvCell(value: unknown) { const text = value == null ? "" : typeof value === "string" ? value : JSON.stringify(value); return `"${text.replaceAll('"', '""')}"`; }
function toCsv(rows: Record<string, unknown>[]) { if (!rows.length) return ""; const keys = Object.keys(rows[0]); return [keys.map(csvCell).join(","), ...rows.map((row) => keys.map((key) => csvCell(row[key])).join(","))].join("\n"); }
async function sha256(value: string) { const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join(""); }
function validUrlList(value: unknown) { return Array.isArray(value) && value.length <= 200 && value.every((item) => typeof item === "string" && /^https?:\/\//i.test(item)); }
function validPayload(input: Record<string, unknown>) { return typeof input.prompt_code === "string" && /^P(?:0[1-9]|[1-3][0-9]|40)$/.test(input.prompt_code) && typeof input.platform === "string" && input.platform.length > 0 && input.platform.length <= 80 && typeof input.model_name === "string" && input.model_name.length <= 160 && typeof input.run_timestamp === "string" && !Number.isNaN(Date.parse(input.run_timestamp)) && typeof input.response_text === "string" && input.response_text.length > 0 && input.response_text.length <= 5000000 && typeof input.response_markdown === "string" && input.response_markdown.length <= 1000000 && validUrlList(input.source_urls) && validUrlList(input.doi_urls) && Array.isArray(input.reported_references) && input.reported_references.length <= 500 && ["passed", "failed", "pending"].includes(String(input.protocol_status)) && typeof input.collection_notes === "string" && input.collection_notes.length <= 5000; }

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) return response({ error: "authentication_required" }, 401);
  const client = createClient(supabaseUrl, supabaseKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) return response({ error: "invalid_token" }, 401);

  if (request.method === "POST") {
    let input: Record<string, unknown>;
    try { input = await request.json(); } catch { return response({ error: "invalid_json" }, 400); }
    if (!validPayload(input)) return response({ error: "validation_failed" }, 400);
    const hash = await sha256(input.response_text as string);
    const { data: duplicate } = await client.from("research_runs").select("id").eq("immutable_hash", hash).maybeSingle();
    if (duplicate) return response({ error: "duplicate_hash", id: duplicate.id, hash }, 409);
    const { data, error } = await client.from("research_runs").insert({ ...input, run_timestamp: new Date(input.run_timestamp as string).toISOString(), immutable_hash: hash, submitted_by: user.id }).select("id,immutable_hash").single();
    if (error) return response({ error: "storage_failed", detail: error.message }, 500);
    await client.from("audit_log").insert({ user_id: user.id, action: "create", object_type: "research_run", object_id: data.id, details: { hash, source: "edge-function" } });
    return response({ id: data.id, hash: data.immutable_hash }, 201);
  }

  if (request.method === "GET") {
    const format = new URL(request.url).searchParams.get("format") || "json";
    const [{ data: runs, error: runError }, { data: audits, error: auditError }] = await Promise.all([client.from("research_runs").select("*").order("created_at", { ascending: true }), client.from("citation_audits").select("*").order("audited_at", { ascending: true })]);
    if (runError || auditError) return response({ error: "export_failed" }, 500);
    if (format === "csv") return new Response(toCsv((runs ?? []) as Record<string, unknown>[]), { headers: { ...cors, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=research-runs.csv" } });
    if (format === "jsonl") return new Response((runs ?? []).map((run) => JSON.stringify(run)).join("\n"), { headers: { ...cors, "Content-Type": "application/x-ndjson; charset=utf-8", "Content-Disposition": "attachment; filename=research-runs.jsonl" } });
    if (format === "audit-csv") return new Response(toCsv((audits ?? []) as Record<string, unknown>[]), { headers: { ...cors, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=citation-audits.csv" } });
    if (format === "markdown") return new Response((runs ?? []).map((run) => `# ${run.prompt_code} · ${run.platform}\n\n- Run timestamp: ${run.run_timestamp}\n- Model: ${run.model_name || "not recorded"}\n- SHA-256: ${run.immutable_hash}\n\n## Raw response\n\n${run.response_text}\n`).join("\n---\n"), { headers: { ...cors, "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": "attachment; filename=research-markdown-bundle.md" } });
    return new Response(JSON.stringify({ exported_at: new Date().toISOString(), records: runs ?? [] }, null, 2), { headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Content-Disposition": "attachment; filename=research-runs.json" } });
  }
  return response({ error: "method_not_allowed" }, 405);
});
