export const RESEARCH_RUN_EXPORT_COLUMNS = [
  'id', 'prompt_code', 'platform', 'model_name', 'run_timestamp', 'response_text', 'response_markdown',
  'source_urls', 'doi_urls', 'reported_references', 'protocol_status', 'collection_notes', 'created_at',
  'immutable_hash', 'submitted_by',
];

export const CITATION_AUDIT_EXPORT_COLUMNS = [
  'id', 'research_run_id', 'reference_number', 'cited_author', 'cited_year', 'cited_title', 'reported_doi',
  'verified_doi', 'source_url', 'verification_status', 'claim_support_status', 'notes', 'auditor', 'audited_at',
];

export function csvCell(value: unknown) {
  const text = value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value);
  return `"${text.replaceAll('"', '""')}"`;
}

/**
 * Builds a CSV document. With no rows, the header is still written from the fallback columns,
 * so an empty export is a valid CSV with the correct columns rather than a zero-byte file.
 */
export function toCsv(rows: Record<string, unknown>[], fallbackColumns: string[] = []) {
  const keys = rows[0] ? Object.keys(rows[0]) : fallbackColumns;
  if (keys.length === 0) return '';
  return [keys.map(csvCell).join(','), ...rows.map((row) => keys.map((key) => csvCell(row[key])).join(','))].join('\n');
}
