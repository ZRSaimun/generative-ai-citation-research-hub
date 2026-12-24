import { describe, expect, it } from 'vitest';
import { getPreviewKind } from './preview';

describe('online preview classification', () => {
  it('previews PDF, Word, Excel, image and text formats online', () => {
    expect(getPreviewKind('paper.pdf', 'application/pdf')).toBe('pdf');
    expect(getPreviewKind('draft.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe('docx');
    expect(getPreviewKind('table.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe('xlsx');
    expect(getPreviewKind('figure.PNG', 'application/octet-stream')).toBe('image');
    expect(getPreviewKind('raw.md', 'text/markdown')).toBe('text');
    expect(getPreviewKind('record.json', 'application/json')).toBe('text');
    expect(getPreviewKind('rows.csv', '')).toBe('text');
  });

  it('does not attempt online preview for legacy Office files or archives', () => {
    expect(getPreviewKind('old.doc', 'application/msword')).toBe('unsupported');
    expect(getPreviewKind('old.xls', 'application/vnd.ms-excel')).toBe('unsupported');
    expect(getPreviewKind('deck.pptx', '')).toBe('unsupported');
    expect(getPreviewKind('bundle.zip', 'application/zip')).toBe('unsupported');
  });
});
