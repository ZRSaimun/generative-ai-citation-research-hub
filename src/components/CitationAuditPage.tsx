import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { CitationAudit, ResearchRun } from '../lib/types';
import './research-tools.css';

export default function CitationAuditPage() {
  const [runs, setRuns] = useState<ResearchRun[]>([]);
  const [audits, setAudits] = useState<CitationAudit[]>([]);
  const [selectedRun, setSelectedRun] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('1');
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState('');
  const [title, setTitle] = useState('');
  const [reportedDoi, setReportedDoi] = useState('');
  const [verifiedDoi, setVerifiedDoi] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<CitationAudit['verification_status']>('pending');
  const [claimSupport, setClaimSupport] = useState<CitationAudit['claim_support_status']>('not_assessed');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const [{ data: runData }, { data: auditData }] = await Promise.all([
      supabase.from('research_runs').select('*').order('created_at', { ascending: false }),
      supabase.from('citation_audits').select('*').order('audited_at', { ascending: false }),
    ]);
    setRuns((runData ?? []) as ResearchRun[]);
    setAudits((auditData ?? []) as CitationAudit[]);
  }
  useEffect(() => { load(); }, []);

  const selectedAudits = useMemo(() => audits.filter((audit) => !selectedRun || audit.research_run_id === selectedRun), [audits, selectedRun]);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    if (!selectedRun) { setError('Select a research run first.'); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError('Sign in before recording an audit.'); return; }
    const { error: insertError } = await supabase.from('citation_audits').insert({
      research_run_id: selectedRun, reference_number: Number(referenceNumber), cited_author: author || null,
      cited_year: year ? Number(year) : null, cited_title: title || null, reported_doi: reportedDoi || null,
      verified_doi: verifiedDoi || null, verification_status: verificationStatus, claim_support_status: claimSupport,
      notes: notes || null, auditor: user.id, audited_at: new Date().toISOString(),
    });
    if (insertError) { setError(insertError.message); return; }
    setMessage('Citation audit saved as a new audit record.'); setAuthor(''); setYear(''); setTitle(''); setReportedDoi(''); setVerifiedDoi(''); setNotes(''); await load();
  }

  return <section className="research-tool-page"><div className="page-heading"><p className="eyebrow">CITATION AUDIT WORKSPACE</p><h1>Verify each reference.</h1><p>Record what was reported, what was verified, and whether the cited source supports the claim. Audits never rewrite the original response.</p></div><div className="tool-grid"><form className="upload-form audit-form" onSubmit={submit}><h2>New audit record</h2><label>Research run<select value={selectedRun} onChange={(event) => setSelectedRun(event.target.value)}><option value="">Select a run…</option>{runs.map((run) => <option key={run.id} value={run.id}>{run.prompt_code} · {run.platform} · {new Date(run.run_timestamp).toLocaleDateString('en-GB')}</option>)}</select></label><div className="form-grid"><label>Reference number<input type="number" min="1" value={referenceNumber} onChange={(event) => setReferenceNumber(event.target.value)} /></label><label>Cited year<input type="number" min="0" max="2100" value={year} onChange={(event) => setYear(event.target.value)} /></label></div><label>Cited author<input value={author} onChange={(event) => setAuthor(event.target.value)} /></label><label>Cited title<input value={title} onChange={(event) => setTitle(event.target.value)} /></label><div className="form-grid"><label>Reported DOI<input value={reportedDoi} onChange={(event) => setReportedDoi(event.target.value)} placeholder="Preserve exactly as reported" /></label><label>Verified DOI<input value={verifiedDoi} onChange={(event) => setVerifiedDoi(event.target.value)} placeholder="Leave blank if not found" /></label></div><div className="form-grid"><label>Verification status<select value={verificationStatus} onChange={(event) => setVerificationStatus(event.target.value as CitationAudit['verification_status'])}><option value="pending">Pending</option><option value="verified">Verified</option><option value="not_found">Not found</option><option value="conflict">Conflict</option></select></label><label>Claim support<select value={claimSupport} onChange={(event) => setClaimSupport(event.target.value as CitationAudit['claim_support_status'])}><option value="not_assessed">Not assessed</option><option value="supported">Supported</option><option value="partial">Partial</option><option value="unsupported">Unsupported</option></select></label></div><label>Audit notes<textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Record uncertainty and verification notes only." /></label>{error && <div className="error">{error}</div>}{message && <div className="success">{message}</div>}<button className="primary" type="submit">Save audit record</button></form><div className="panel audit-list"><div className="panel-head"><div><p className="eyebrow">AUDIT REGISTER</p><h2>Recorded checks</h2></div><span className="file-count">{selectedAudits.length} record{selectedAudits.length === 1 ? '' : 's'}</span></div>{selectedAudits.length === 0 ? <div className="empty"><span>✓</span><h3>No citation audits yet</h3><p>Choose a run and create the first reference-level audit.</p></div> : <div className="audit-rows">{selectedAudits.map((audit) => <div className="audit-row" key={audit.id}><div><strong>Reference {audit.reference_number}</strong><span>{audit.cited_author || 'Author not recorded'} · {audit.cited_year || 'year not recorded'}</span></div><div><span className={`audit-pill ${audit.verification_status}`}>{audit.verification_status.replace('_', ' ')}</span><span className={`audit-pill ${audit.claim_support_status}`}>{audit.claim_support_status.replace('_', ' ')}</span></div></div>)}</div>}</div></div></section>;
}
