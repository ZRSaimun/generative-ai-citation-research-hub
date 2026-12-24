import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { ResearchFile, ResearchRun } from '../lib/types';
import { dashboardCards } from '../lib/dashboardCards';
import FilePreviewModal from './FilePreviewModal';
import './dashboard.css';
import './dashboard-premium.css';

type Tab = 'recent' | 'responses' | 'audits' | 'exports';

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function fileKind(file: ResearchFile) {
  const name = `${file.display_name} ${file.original_file_name}`.toLowerCase();
  if (name.includes('audit') || name.includes('citation')) return 'audits';
  if (name.includes('export') || name.endsWith('.csv') || name.endsWith('.jsonl')) return 'exports';
  if (name.includes('response') || name.includes('claude') || name.includes('gemini') || name.includes('perplexity')) return 'responses';
  return 'recent';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [files, setFiles] = useState<ResearchFile[]>([]);
  const [runs, setRuns] = useState<ResearchRun[]>([]);
  const [audits, setAudits] = useState<Array<{ verification_status: string }>>([]);
  const [tab, setTab] = useState<Tab>('recent');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [openError, setOpenError] = useState('');
  const [viewer, setViewer] = useState<{ file: ResearchFile; url: string } | null>(null);

  useEffect(() => {
    async function loadWorkspace() {
      const [{ data: fileData, error: fileError }, { data: runData, error: runError }, { data: auditData, error: auditError }] = await Promise.all([
        supabase.from('research_files').select('*').order('created_at', { ascending: false }),
        supabase.from('research_runs').select('*').order('created_at', { ascending: false }),
        supabase.from('citation_audits').select('verification_status'),
      ]);
      const failure = fileError ?? runError ?? auditError;
      if (failure) setLoadError(failure.message);
      setFiles((fileData ?? []) as ResearchFile[]);
      setRuns((runData ?? []) as ResearchRun[]);
      setAudits((auditData ?? []) as Array<{ verification_status: string }>);
      setLoading(false);
    }
    loadWorkspace();
  }, []);

  const visibleFiles = useMemo(() => files.filter((file) => {
    const matchesTab = tab === 'recent' || fileKind(file) === tab;
    const haystack = `${file.display_name} ${file.original_file_name} ${file.description}`.toLowerCase();
    return matchesTab && haystack.includes(search.toLowerCase());
  }), [files, search, tab]);

  async function openFile(file: ResearchFile) {
    setOpenError('');
    // Files are private: the preview uses a short-lived signed URL issued only to an authenticated session.
    const { data, error } = await supabase.storage.from('research-files').createSignedUrl(file.storage_path, 300);
    if (error || !data?.signedUrl) { setOpenError(error?.message ?? 'The file could not be opened.'); return; }
    setViewer({ file, url: data.signedUrl });
  }

  return <section className="workspace-dashboard">
    <div className="workspace-welcome">
      <p className="workspace-kicker">YOUR RESEARCH WORKSPACE</p>
      <h1>Welcome to your<br /><span>Research Hub.</span></h1>
      <p className="workspace-subtitle">A focused place to collect, preserve and inspect every piece of evidence for <em>Verify Before You Trust.</em></p>
    </div>

    <div className="workspace-actions">
      <button type="button" className="workspace-primary-action" onClick={() => navigate('/files#cloud-upload')}><span>＋</span> Upload a file</button>
      <Link className="workspace-secondary-action" to="/upload"><span>＋</span> Add raw AI response</Link>
    </div>

    <div className="workspace-metrics"><div><span>Cloud files</span><strong>{loading ? '—' : files.length}</strong></div><div><span>Raw research runs</span><strong>{loading ? '—' : runs.length}</strong></div><div><span>Verified citations</span><strong>{loading ? '—' : audits.filter((audit) => audit.verification_status === 'verified').length}</strong></div><div><span>Protocol failures</span><strong className={runs.some((run) => run.protocol_status === 'failed') ? 'metric-warn' : ''}>{loading ? '—' : runs.filter((run) => run.protocol_status === 'failed').length}</strong></div></div>
    {loadError && <div className="error">Some workspace data could not be loaded: {loadError}</div>}

    <div className="workspace-shortcuts-head">
      <div className="workspace-tabs" role="tablist" aria-label="Research workspace categories">
        <button type="button" className={tab === 'recent' ? 'selected' : ''} onClick={() => setTab('recent')}>Recent</button>
        <button type="button" className={tab === 'responses' ? 'selected' : ''} onClick={() => setTab('responses')}>Raw responses</button>
        <button type="button" className={tab === 'audits' ? 'selected' : ''} onClick={() => setTab('audits')}>Citation audits</button>
        <button type="button" className={tab === 'exports' ? 'selected' : ''} onClick={() => setTab('exports')}>Exports</button>
      </div>
      <label className="template-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search research files" /></label>
    </div>

    <div className="workspace-cards">
      {dashboardCards.map((card) => <button type="button" key={card.title} className="workspace-card" onClick={() => navigate(card.to)} aria-label={`Open ${card.title}`}>
        <div className="workspace-card-art"><span>{card.icon}</span><small>RESEARCH HUB</small></div>
        <strong>{card.title}</strong>
        <p>{card.description}</p>
        <span className="workspace-card-open">Open →</span>
      </button>)}
    </div>

    <div className="my-documents-head">
      <div><h2>My research documents</h2><p>{files.length} cloud file{files.length === 1 ? '' : 's'} · {runs.length} raw run{runs.length === 1 ? '' : 's'}</p></div>
      <Link className="all-documents-link" to="/files">Open research cloud →</Link>
    </div>

    <div className="documents-panel">
      <div className="documents-toolbar"><button type="button" className={`document-filter ${tab === 'recent' ? 'active' : ''}`} onClick={() => setTab('recent')}>◷ &nbsp; Recent</button><div className="document-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter by name or type" /></div></div>
      {openError && <div className="error">{openError}</div>}
      <div className="document-table-head"><span>Name</span><span>Opened</span><span>Owner</span><span>Activity</span></div>
      {loading ? <div className="documents-empty">Loading your research workspace…</div> : visibleFiles.length === 0 ? <div className="documents-empty"><strong>No files in this view yet</strong><span>Upload a research file and it will appear here with its permanent number and SHA-256 receipt.</span><Link to="/files#cloud-upload">Upload your first file →</Link></div> : <div className="document-rows">{visibleFiles.slice(0, 12).map((file) => <button type="button" className="document-row" key={file.id} onClick={() => openFile(file)}>
        <div className="document-name"><span className="document-file-icon">{file.original_file_name.toLowerCase().endsWith('.pdf') ? 'PDF' : 'DOC'}</span><div><strong>{file.display_name}</strong><small>#{file.file_number} · {file.original_file_name}</small></div></div>
        <span>{new Date(file.created_at).toLocaleDateString('en-GB')}</span>
        <span>Research team</span>
        <span>{formatBytes(file.file_size)} · SHA-256</span>
      </button>)}</div>}
    </div>

    <div className="workspace-integrity"><span>✓</span><div><strong>Evidence integrity is active</strong><p>Original files and raw responses remain unchanged. Missing information stays missing.</p></div><code>SHA-256</code></div>
    {viewer && <FilePreviewModal file={viewer.file} previewUrl={viewer.url} onClose={() => setViewer(null)} />}
  </section>;
}
