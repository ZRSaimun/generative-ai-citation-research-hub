import { describe, expect, it } from 'vitest';
import { CITATION_AUDIT_EXPORT_COLUMNS, RESEARCH_RUN_EXPORT_COLUMNS, toCsv } from './csv';

describe('CSV export', () => {
  it('writes the research-run header even when there are no records', () => {
    const csv = toCsv([], RESEARCH_RUN_EXPORT_COLUMNS);
    expect(csv.split(',')).toHaveLength(RESEARCH_RUN_EXPORT_COLUMNS.length);
    expect(csv.startsWith('"id","prompt_code"')).toBe(true);
    expect(csv.includes('\n')).toBe(false);
  });

  it('writes the citation-audit header when there are no audits', () => {
    expect(toCsv([], CITATION_AUDIT_EXPORT_COLUMNS).split('\n')).toHaveLength(1);
    expect(toCsv([], CITATION_AUDIT_EXPORT_COLUMNS)).toContain('"verification_status"');
  });

  it('returns an empty document only when no columns are known at all', () => {
    expect(toCsv([])).toBe('');
  });

  it('quotes commas, quotes and newlines, and serialises objects and nulls', () => {
    const csv = toCsv([{ text: 'a, "b"\nc', list: ['https://doi.org/10.1/x'], missing: null }]);
    expect(csv).toBe('"text","list","missing"\n"a, ""b""\nc","[""https://doi.org/10.1/x""]",""');
  });

  it('writes one line per record after the header', () => {
    const csv = toCsv([{ a: 1 }, { a: 2 }]);
    expect(csv.split('\n')).toEqual(['"a"', '"1"', '"2"']);
  });
});
