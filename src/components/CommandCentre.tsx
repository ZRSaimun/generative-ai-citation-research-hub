import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { PLANNED_RUNS, PLATFORMS, summariseMatrix, wilsonInterval, type CellStatus } from '../lib/benchmarkStatus';
import type { CitationAudit, Prompt, ResearchRun } from '../lib/types';
import './command-centre.css';

const STATUS_LABEL: Record<CellStatus, string> = {
  passed: 'passed',
  pending_review: 'pending review',
  failed: 'failed',
  duplicate: 'duplicate',
  missing: 'missing',
};
const STATUS_FILTERS: CellStatus[] = ['passed', 'pending_review', 'failed', 'duplicate', 'missing'];

export default function CommandCentre() {
  const navigate = useNavigate();
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [runs, setRuns] = useState<ResearchRun[]>([]);
  const [audits, setAudits] = useState<CitationAudit[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [platformFilter, setPlatformFilter] = useState('All platforms');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from('prompts').select('*').order('prompt_code'),
      supabase.from('research_runs').select('*').order('created_at', { ascending: false }),
      supabase.from('citation_audits').select('*'),
    ]).then(([promptResult, runResult, auditResult]) => {
      if (!active) return;
      const errors = [promptResult.error, runResult.error, auditResult.error].filter(Boolean).map((error) => error!.message);
      setLoadError(errors.length ? `Data could not be loaded (${errors.join('; ')}). Counts are hidden rather than shown as zero.` : null);
      setPrompts((promptResult.data ?? []) as Prompt[]);
      setRuns((runResult.data ?? []) as ResearchRun[]);
      setAudits((auditResult.data ?? []) as CitationAudit[]);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const promptCodes = useMemo(() => (prompts.length ? prompts.map((prompt) => prompt.prompt_code) : undefined), [prompts]);
  const summary = useMemo(() => summariseMatrix(runs, promptCodes ?? undefined, PLATFORMS), [runs, promptCodes]);
  const cellsWithRun = summary.cells.filter((cell) => cell.run).length;
  const nextMissing = summary.cells.find((cell) => cell.status === 'missing');
  const filteredCells = summary.cells.filter((cell) => (platformFilter === 'All platforms' || cell.platform === platformFilter) && (statusFilter === 'All statuses' || cell.status === statusFilter) && `${cell.prompt} ${cell.platform}`.toLowerCase().includes(query.toLowerCase()));
  const platformStats = PLATFORMS.map((platform) => {
    const group = summary.cells.filter((cell) => cell.platform === platform);
    return {
      platform,
      passed: group.filter((cell) => cell.status === 'passed').length,
      pendingReview: group.filter((cell) => cell.status === 'pending_review').length,
      failed: group.filter((cell) => cell.status === 'failed').length,
      missing: group.filter((cell) => cell.status === 'missing').length,
      total: group.length,
    };
  });
  const verified = audits.filter((audit) => audit.verification_status === 'verified').length;
  const support = audits.filter((audit) => audit.claim_support_status === 'supported').length;
  const responseWords = runs.length ? Math.round(runs.reduce((sum, run) => sum + run.response_text.trim().split(/\s+/).filter(Boolean).length, 0) / runs.length) : 0;
  const shown = (value: number) => (loadError ? '—' : value.toLocaleString());
  const collectedPct = Math.round((cellsWithRun / PLANNED_RUNS) * 100);

  return <section className="command-centre">
    <div className="page-heading command-heading"><div><p className="eyebrow">LIVE BENCHMARK COMMAND CENTRE</p><h1>Control the evidence pipeline.</h1><p>One operational view for the planned {PLANNED_RUNS} prompt–platform runs. A run is passed only when its protocol status is Passed; Pending review and Failed are shown separately.</p></div><button className="primary" onClick={() => navigate('/upload')}>Start next run →</button></div>
    {loadError && <div className="error" role="alert">{loadError}</div>}
    <div className="command-summary">
      <div className="command-total"><span>Collected (matrix cells with a stored record)</span><strong>{shown(cellsWithRun)}<small>/ {PLANNED_RUNS}</small></strong><div className="progress-track"><i style={{ width: `${loadError ? 0 : collectedPct}%` }} /></div><em>{loadError ? 'unavailable' : `${collectedPct}% of planned runs collected`}</em></div>
      <div><span>Passed protocol</span><strong>{shown(summary.passed)}</strong><em>only Passed counts here</em></div>
      <div><span>Pending review</span><strong>{shown(summary.pendingReview)}</strong><em>collected, not yet passed</em></div>
      <div><span>Protocol failures</span><strong className="warn-number">{shown(summary.failed)}</strong><em>visible, never hidden</em></div>
    </div>
    <div className="command-summary">
      <div><span>Missing (not yet collected)</span><strong>{shown(summary.missing)}</strong><em>next: {nextMissing ? `${nextMissing.prompt} · ${nextMissing.platform}` : 'none'}</em></div>
      <div><span>Duplicate hashes</span><strong>{shown(summary.duplicate)}</strong><em>rejected or flagged</em></div>
      <div><span>Extra records in one cell</span><strong>{shown(summary.extraRecords)}</strong><em>kept, not counted twice</em></div>
      <div><span>Records outside the matrix</span><strong>{shown(summary.unmatched)}</strong><em>kept, not counted</em></div>
    </div>
    <div className="command-grid">
      <div className="command-panel"><div className="panel-heading"><div><p className="eyebrow">PLATFORM COVERAGE</p><h2>Status by platform</h2></div><span>{loading ? 'Loading…' : `${shown(runs.length)} stored records`}</span></div>{platformStats.map((stat) => <div className="platform-bar" key={stat.platform}><div><strong>{stat.platform}</strong><span>{loadError ? '—' : `${stat.passed} passed · ${stat.pendingReview} pending review · ${stat.failed} failed · ${stat.missing} missing of ${stat.total}`}</span></div><div className="progress-track"><i style={{ width: `${!loadError && stat.total ? (stat.total - stat.missing) / stat.total * 100 : 0}%` }} /></div></div>)}</div>
      <div className="command-panel next-run-panel"><p className="eyebrow">AUTOMATIC NEXT-RUN QUEUE</p><h2>{nextMissing ? `${nextMissing.prompt} · ${nextMissing.platform}` : 'All planned runs have a record'}</h2><p>{nextMissing ? 'Open a fresh chat on this platform, use the frozen prompt, then upload the untouched response.' : 'Review pending-review and failed runs before analysis.'}</p><button className="outline-button" onClick={() => navigate('/upload')}>Open secure upload</button><div className="integrity-line">✓ Raw data stays immutable</div></div>
    </div>
    <div className="command-panel analytics-strip"><div><span>Audited citations</span><strong>{shown(audits.length)}</strong></div><div><span>Verified references</span><strong>{shown(verified)}</strong><em>CI {loadError ? '—' : wilsonInterval(verified, audits.length)}</em></div><div><span>Supported claims</span><strong>{shown(support)}</strong><em>Separate from DOI validity</em></div><div><span>Average response length</span><strong>{shown(responseWords)}</strong><em>words per saved run</em></div></div>
    <div className="command-panel run-register"><div className="panel-heading"><div><p className="eyebrow">RUN REGISTER</p><h2>Every planned combination</h2></div><div className="register-controls"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search prompt or platform" /><select value={platformFilter} onChange={(event) => setPlatformFilter(event.target.value)}><option>All platforms</option>{PLATFORMS.map((platform) => <option key={platform}>{platform}</option>)}</select><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All statuses</option>{STATUS_FILTERS.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}</select></div></div><div className="run-register-grid">{filteredCells.map((cell) => <button key={`${cell.prompt}-${cell.platform}`} className={`run-cell ${cell.status}`} onClick={() => cell.run ? navigate(`/runs/${cell.run.id}`) : navigate('/upload')}><span>{cell.prompt}</span><strong>{cell.platform}</strong><em>{STATUS_LABEL[cell.status]}</em></button>)}</div></div>
    <div className="command-panel graph-panel"><div className="panel-heading"><div><p className="eyebrow">EVIDENCE GRAPH</p><h2>Prompt → response → citation → decision</h2></div><button className="outline-button" onClick={() => navigate('/audits')}>Open audit workspace</button></div><div className="graph-flow"><div className="graph-node"><b>{summary.cells.length / PLATFORMS.length}</b><span>Prompts</span></div><i>→</i><div className="graph-node"><b>{shown(runs.length)}</b><span>Raw runs</span></div><i>→</i><div className="graph-node"><b>{shown(audits.length)}</b><span>Audits</span></div><i>→</i><div className="graph-node"><b>{shown(verified)}</b><span>Verified</span></div></div></div>
  </section>;
}
