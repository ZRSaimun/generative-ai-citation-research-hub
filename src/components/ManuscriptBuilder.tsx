import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { PLANNED_RUNS, summariseMatrix } from '../lib/benchmarkStatus';
import { buildDraftLatex, buildDraftMarkdown, type DraftFigures } from '../lib/manuscriptDraft';
import type { CitationAudit, ResearchRun } from '../lib/types';
import './command-centre.css';

function download(name: string, content: string, type: string) { const url = URL.createObjectURL(new Blob([content], { type })); const link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); }

function figuresFrom(runs: ResearchRun[], audits: CitationAudit[]): DraftFigures {
  const matrix = summariseMatrix(runs);
  const platformConditions = new Set(runs.map((run) => run.platform.toLowerCase().replace(/[^a-z0-9]/g, ''))).size;
  return {
    collected: runs.length,
    passed: matrix.passed,
    pendingReview: matrix.pendingReview,
    failed: matrix.failed,
    duplicate: matrix.duplicate,
    platformConditions,
    audits: audits.length,
    verified: audits.filter((audit) => audit.verification_status === 'verified').length,
    verificationPending: audits.filter((audit) => audit.verification_status === 'pending').length,
    conflict: audits.filter((audit) => audit.verification_status === 'conflict').length,
    notFound: audits.filter((audit) => audit.verification_status === 'not_found').length,
    supported: audits.filter((audit) => audit.claim_support_status === 'supported').length,
    partial: audits.filter((audit) => audit.claim_support_status === 'partial').length,
    unsupported: audits.filter((audit) => audit.claim_support_status === 'unsupported').length,
    notAssessed: audits.filter((audit) => audit.claim_support_status === 'not_assessed').length,
  };
}

export default function ManuscriptBuilder() {
  const [runs, setRuns] = useState<ResearchRun[]>([]);
  const [audits, setAudits] = useState<CitationAudit[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([supabase.from('research_runs').select('*'), supabase.from('citation_audits').select('*')]).then(([runResult, auditResult]) => {
      if (!active) return;
      const errors = [runResult.error, auditResult.error].filter(Boolean).map((error) => error!.message);
      setLoadError(errors.length ? `Data could not be loaded (${errors.join('; ')}). The draft is not shown.` : null);
      setRuns((runResult.data ?? []) as ResearchRun[]);
      setAudits((auditResult.data ?? []) as CitationAudit[]);
      setLoaded(true);
    });
    return () => { active = false; };
  }, []);

  const figures = useMemo(() => figuresFrom(runs, audits), [runs, audits]);
  const markdown = buildDraftMarkdown(figures);
  const ready = loaded && !loadError;

  return <section className="research-tool-page manuscript-builder">
    <div className="page-heading"><p className="eyebrow">MANUSCRIPT BUILDER</p><h1>Preliminary draft from current records.</h1><p>The builder assembles a transparent, preliminary draft from current database records. It states how much of the {PLANNED_RUNS}-run plan is collected, never invents results, and never hides incomplete collection.</p></div>
    {loadError && <div className="error" role="alert">{loadError}</div>}
    <div className="manuscript-status"><div><span>Raw runs collected</span><strong>{ready ? `${figures.collected} of ${PLANNED_RUNS}` : '—'}</strong></div><div><span>Citation-audit records</span><strong>{ready ? figures.audits : '—'}</strong></div><div><span>Status</span><strong>{ready ? 'Preliminary — collection incomplete' : '—'}</strong></div></div>
    <div className="manuscript-actions"><button className="primary" disabled={!ready} onClick={() => { download('verify-before-you-trust-preliminary-draft.md', markdown, 'text/markdown'); setMessage('Preliminary Markdown draft downloaded.'); }}>Export Markdown</button><button className="outline-button" disabled={!ready} onClick={() => download('verify-before-you-trust-preliminary-draft.tex', buildDraftLatex(figures), 'application/x-tex')}>Export LaTeX</button><button className="outline-button" disabled={!ready} onClick={() => download('verify-before-you-trust-preliminary-draft.doc', `<html><body>${markdown.replaceAll('\n', '<br>')}</body></html>`, 'application/msword')}>Export Word-compatible file</button><button className="outline-button" onClick={() => window.print()}>Print / Save as PDF</button></div>
    {message && <div className="success">{message}</div>}
    <div className="manuscript-preview"><p className="eyebrow">LIVE DRAFT PREVIEW · PRELIMINARY</p><pre>{ready ? markdown : 'Not shown until the data loads.'}</pre></div>
    <div className="cloud-note">This is a preliminary, data-linked draft. It is not a results report and does not replace peer review, independent verification or the final statistical analysis.</div>
  </section>;
}
