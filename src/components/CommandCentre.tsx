import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { CitationAudit, Prompt, ResearchRun } from '../lib/types';
import './command-centre.css';

const PLATFORMS = ['ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'Microsoft Copilot', 'DeepSeek', 'Grok'];
type RunStatus = 'completed' | 'failed' | 'duplicate' | 'pending';
type Cell = { prompt: string; platform: string; run?: ResearchRun; status: RunStatus };

function normalize(value: string) { return value.toLowerCase().replace(/[^a-z0-9]/g, ''); }
function statusOf(run: ResearchRun | undefined, duplicate: boolean): RunStatus { if (!run) return 'pending'; if (duplicate) return 'duplicate'; if (run.protocol_status === 'failed') return 'failed'; return 'completed'; }
function wilson(successes: number, total: number) { if (!total) return '—'; const p = successes / total; const z = 1.96; const denominator = 1 + z * z / total; const centre = (p + z * z / (2 * total)) / denominator; const spread = z * Math.sqrt((p * (1 - p) + z * z / (4 * total)) / total) / denominator; return `${Math.round(Math.max(0, centre - spread) * 100)}–${Math.round(Math.min(1, centre + spread) * 100)}%`; }

export default function CommandCentre() {
  const navigate = useNavigate();
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [runs, setRuns] = useState<ResearchRun[]>([]);
  const [audits, setAudits] = useState<CitationAudit[]>([]);
  const [loading, setLoading] = useState(true);
  const [platformFilter, setPlatformFilter] = useState('All platforms');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [query, setQuery] = useState('');

  useEffect(() => { Promise.all([
    supabase.from('prompts').select('*').order('prompt_code'),
    supabase.from('research_runs').select('*').order('created_at', { ascending: false }),
    supabase.from('citation_audits').select('*'),
  ]).then(([promptResult, runResult, auditResult]) => {
    setPrompts((promptResult.data ?? []) as Prompt[]); setRuns((runResult.data ?? []) as ResearchRun[]); setAudits((auditResult.data ?? []) as CitationAudit[]); setLoading(false);
  }); }, []);

  const promptCodes = useMemo(() => prompts.length ? prompts.map((prompt) => prompt.prompt_code) : Array.from({ length: 40 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`), [prompts]);
  const duplicateHashes = useMemo(() => { const counts = new Map<string, number>(); runs.forEach((run) => counts.set(run.immutable_hash, (counts.get(run.immutable_hash) ?? 0) + 1)); return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([hash]) => hash)); }, [runs]);
  const cells = useMemo<Cell[]>(() => promptCodes.flatMap((prompt) => PLATFORMS.map((platform) => { const run = runs.find((item) => item.prompt_code === prompt && normalize(item.platform) === normalize(platform)); return { prompt, platform, run, status: statusOf(run, run ? duplicateHashes.has(run.immutable_hash) : false) }; })), [promptCodes, runs, duplicateHashes]);
  const filteredCells = cells.filter((cell) => (platformFilter === 'All platforms' || cell.platform === platformFilter) && (statusFilter === 'All statuses' || cell.status === statusFilter) && `${cell.prompt} ${cell.platform}`.toLowerCase().includes(query.toLowerCase()));
  const completed = cells.filter((cell) => cell.status === 'completed').length;
  const failed = cells.filter((cell) => cell.status === 'failed').length;
  const duplicate = cells.filter((cell) => cell.status === 'duplicate').length;
  const pending = cells.filter((cell) => cell.status === 'pending').length;
  const nextRun = cells.find((cell) => cell.status === 'pending');
  const platformStats = PLATFORMS.map((platform) => { const group = cells.filter((cell) => cell.platform === platform); return { platform, complete: group.filter((cell) => cell.status === 'completed').length, total: group.length, failed: group.filter((cell) => cell.status === 'failed').length }; });
  const verified = audits.filter((audit) => audit.verification_status === 'verified').length;
  const support = audits.filter((audit) => audit.claim_support_status === 'supported').length;
  const responseWords = runs.length ? Math.round(runs.reduce((sum, run) => sum + run.response_text.trim().split(/\s+/).filter(Boolean).length, 0) / runs.length) : 0;

  return <section className="command-centre"><div className="page-heading command-heading"><div><p className="eyebrow">LIVE BENCHMARK COMMAND CENTRE</p><h1>Control the evidence pipeline.</h1><p>One operational view for the planned 280 prompt–platform runs. Nothing is counted as complete until a genuine response exists.</p></div><button className="primary" onClick={() => nextRun?.run ? navigate(`/runs/${nextRun.run.id}`) : navigate('/upload')}>Start next run →</button></div>
    <div className="command-summary"><div className="command-total"><span>Benchmark progress</span><strong>{completed}<small>/ 280</small></strong><div className="progress-track"><i style={{ width: `${Math.round(completed / 2.8)}%` }} /></div><em>{Math.round(completed / 2.8)}% complete</em></div><div><span>Pending queue</span><strong>{pending}</strong><em>next: {nextRun ? `${nextRun.prompt} · ${nextRun.platform}` : 'complete'}</em></div><div><span>Protocol failures</span><strong className="warn-number">{failed}</strong><em>visible, never hidden</em></div><div><span>Duplicate hashes</span><strong>{duplicate}</strong><em>rejected or flagged</em></div></div>
    <div className="command-grid"><div className="command-panel"><div className="panel-heading"><div><p className="eyebrow">PLATFORM COVERAGE</p><h2>Completion by platform</h2></div><span>{loading ? 'Loading…' : `${runs.length} saved runs`}</span></div>{platformStats.map((stat) => <div className="platform-bar" key={stat.platform}><div><strong>{stat.platform}</strong><span>{stat.complete}/{stat.total} complete · {stat.failed} failed</span></div><div className="progress-track"><i style={{ width: `${stat.total ? stat.complete / stat.total * 100 : 0}%` }} /></div></div>)}</div><div className="command-panel next-run-panel"><p className="eyebrow">AUTOMATIC NEXT-RUN QUEUE</p><h2>{nextRun ? `${nextRun.prompt} · ${nextRun.platform}` : 'All planned runs have a record'}</h2><p>{nextRun ? 'Open a fresh chat on this platform, use the frozen prompt, then upload the untouched response.' : 'Review missing-data and protocol notes before analysis.'}</p>{nextRun && <button className="outline-button" onClick={() => navigate('/upload')}>Open secure upload</button>}<div className="integrity-line">✓ Raw data stays immutable</div></div></div>
    <div className="command-panel analytics-strip"><div><span>Audited citations</span><strong>{audits.length}</strong></div><div><span>Verified references</span><strong>{verified}</strong><em>CI {wilson(verified, audits.length)}</em></div><div><span>Supported claims</span><strong>{support}</strong><em>Separate from DOI validity</em></div><div><span>Average response length</span><strong>{responseWords.toLocaleString()}</strong><em>words per saved run</em></div></div>
    <div className="command-panel run-register"><div className="panel-heading"><div><p className="eyebrow">RUN REGISTER</p><h2>Every planned combination</h2></div><div className="register-controls"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search prompt or platform" /><select value={platformFilter} onChange={(event) => setPlatformFilter(event.target.value)}><option>All platforms</option>{PLATFORMS.map((platform) => <option key={platform}>{platform}</option>)}</select><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All statuses</option>{(['completed', 'pending', 'failed', 'duplicate'] as RunStatus[]).map((status) => <option key={status}>{status}</option>)}</select></div></div><div className="run-register-grid">{filteredCells.map((cell) => <button key={`${cell.prompt}-${cell.platform}`} className={`run-cell ${cell.status}`} onClick={() => cell.run ? navigate(`/runs/${cell.run.id}`) : navigate('/upload')}><span>{cell.prompt}</span><strong>{cell.platform}</strong><em>{cell.status}</em></button>)}</div></div>
    <div className="command-panel graph-panel"><div className="panel-heading"><div><p className="eyebrow">EVIDENCE GRAPH</p><h2>Prompt → response → citation → decision</h2></div><button className="outline-button" onClick={() => navigate('/audits')}>Open audit workspace</button></div><div className="graph-flow"><div className="graph-node"><b>{promptCodes.length}</b><span>Prompts</span></div><i>→</i><div className="graph-node"><b>{runs.length}</b><span>Raw runs</span></div><i>→</i><div className="graph-node"><b>{audits.length}</b><span>Audits</span></div><i>→</i><div className="graph-node"><b>{verified}</b><span>Verified</span></div></div></div>
  </section>;
}
