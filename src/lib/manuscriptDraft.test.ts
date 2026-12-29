import { describe, expect, it } from 'vitest';
import { buildDraftLatex, buildDraftMarkdown, type DraftFigures } from './manuscriptDraft';

const figures: DraftFigures = {
  collected: 30, passed: 0, pendingReview: 1, failed: 1, duplicate: 0, platformConditions: 7,
  audits: 100, verified: 60, verificationPending: 36, conflict: 3, notFound: 1,
  supported: 44, partial: 17, unsupported: 1, notAssessed: 38,
};

describe('buildDraftMarkdown', () => {
  const markdown = buildDraftMarkdown(figures);

  it('states the dataset is preliminary and incomplete', () => {
    expect(markdown).toContain('PRELIMINARY: 30 of 280 planned prompt–platform runs are collected');
    expect(markdown).toContain('Collection is incomplete');
  });

  it('does not claim the study is complete or final', () => {
    expect(markdown).not.toMatch(/collected 30 preserved/i);
    expect(markdown).not.toMatch(/\bfinal results? (are|show)/i);
    expect(markdown).toContain('They are not final benchmark results');
    expect(markdown).toContain('No inferential statistics are reported');
  });

  it('keeps protocol failures and pending runs visible', () => {
    expect(markdown).toContain('1 failed (protocol failure, retained unchanged)');
    expect(markdown).toContain('1 pending review');
  });

  it('reports verification and support as separate counts', () => {
    expect(markdown).toContain('60 verified');
    expect(markdown).toContain('44 supported');
    expect(markdown).toContain('17 partial');
  });
});

describe('buildDraftLatex', () => {
  it('carries the same preliminary status and no inferential claims', () => {
    const latex = buildDraftLatex(figures);
    expect(latex).toContain('30 of 280 planned');
    expect(latex).toContain('No inferential statistics are reported');
    expect(latex).not.toMatch(/p\s*[<=>]\s*0\./);
  });
});
