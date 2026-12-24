import { describe, expect, it } from 'vitest';
import { researchRunSchema } from './validation';

const valid = { prompt_code: 'P13', platform: 'Claude', model_name: 'Claude', run_timestamp: '2026-12-24T00:00:00.000Z', response_text: 'Raw response', response_markdown: '', source_urls: ['https://example.org/source'], doi_urls: ['https://doi.org/10.1234/example'], reported_references: [], protocol_status: 'pending' as const, collection_notes: '' };

describe('research run validation', () => {
  it('accepts a complete valid payload', () => { expect(researchRunSchema.safeParse(valid).success).toBe(true); });
  it('rejects an unknown prompt code', () => { expect(researchRunSchema.safeParse({ ...valid, prompt_code: 'P41' }).success).toBe(false); });
  it('rejects a non-DOI URL in the DOI list', () => { expect(researchRunSchema.safeParse({ ...valid, doi_urls: ['https://example.org/not-a-doi'] }).success).toBe(false); });
  it('rejects an empty raw response', () => { expect(researchRunSchema.safeParse({ ...valid, response_text: '' }).success).toBe(false); });
});
