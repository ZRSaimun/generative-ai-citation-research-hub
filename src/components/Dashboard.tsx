import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { ResearchFile, ResearchRun } from '../lib/types';
import FilePreviewModal from './FilePreviewModal';
import './dashboard.css';
import './dashboard-premium.css';

type Tab = 'recent' | 'responses' | 'audits' | 'exports';

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function fileKind(file: ResearchFile): Tab {
  const name = `${file.display_name} ${file.original_file_name}`.toLowerCase();
  if (name.includes('audit') || name.includes('citation')) return 'audits';
  if (name.includes('export') || name.endsWith('.csv') || name.endsWith('.jsonl')) return 'exports';
  if (name.includes('response') || name.includes('claude') || name.includes('gemini') || name.includes('perplexity') || name.includes('chatgpt')) return 'responses';
  return 'recent';
}

function fileBadge(file: ResearchFile) {
  const extension = file.original_file_name.split('.').pop()?.toUpperCase() || 'FILE';
  if (extension === 'DOCX' || extension === 'DOC') return 'WORD';
  if (extension === 'PDF') return 'PDF';
  if (extension === 'XLSX' || extension === 'XLS' || extension === 'CSV') return 'DATA';
  if (extension === 'MD' || extension === 'TXT') return 'TEXT';
  return extension.slice(0, 6);
}

const PUBLIC_RESOURCES = [
  { href: '/manuscript', title: 'Research manuscript', description: 'Read the current evidence-linked draft and study scope.', badge: 'MANUSCRIPT', accent: 'word', protected: false },
  { href: '/prompts', title: 'Frozen prompt bank', description: 'Review the P01–P40 benchmark prompt structure.', badge: 'PROMPTS', accent: 'text', protected: false },
  { href: '/protocol', title: 'Collection protocol', description: 'See the reproducibility and evidence-integrity rules.', badge: 'PROTOCOL', accent: 'data', protected: false },
  { href: '/audits', title: 'Citation audit workspace', description: 'Detailed DOI checks and claim-support decisions.', badge: 'PRIVATE', accent: 'pdf', protected: true },
] as const;

function fileAccent(file: ResearchFile) {
  const kind = fileBadge(file);
  if (kind === 'WORD') return 'word';
  if (kind === 'PDF') return 'pdf';
  if (kind === 'DATA') return 'data';
  if (kind === 'TEXT') return 'text';
  return 'file';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [files, setFiles] = useState<ResearchFile[]>([]);
  const [runs, setRuns] = useState<ResearchRun[]>([]);
  const [audits, setAudits] = useState<Array<{ verification_status: string }>>([]);
  const [tab, setTab] = useState<Tab>('recent');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [openError, setOpenError] = useState('');
  const [viewer, setViewer] = useState<{ file: ResearchFile; url: string } | null>(null);

  useEffect(() => {
    async function loadWorkspace() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setSignedIn(false);
        setLoading(false);
        return;
      }
      setSignedIn(true);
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
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setSignedIn(false);
        setFiles([]);
        setRuns([]);
        setAudits([]);
        setLoadError('');
        setLoading(false);
      } else {
        loadWorkspace();
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const visibleFiles = useMemo(() => files.filter((file) => {
    const matchesTab = tab === 'recent' || fileKind(file) === tab;
    const haystack = `${file.display_name} ${file.original_file_name} ${file.description}`.toLowerCase();
    return matchesTab && haystack.includes(search.toLowerCase());
  }), [files, search, tab]);

  async function openFile(file: ResearchFile) {
    setOpenError('');
    const { data, error } = await supabase.storage.from('research-files').createSignedUrl(file.storage_path, 300);
    if (error || !data?.signedUrl) {
      setOpenError(error?.message ?? 'The file could not be opened.');
      return;
    }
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

    <section className="public-library" aria-labelledby="public-library-title">
      <div className="public-library-heading">
        <div>
          <p className="workspace-kicker">PUBLIC RESEARCH LIBRARY</p>
          <h2 id="public-library-title">Explore selected evidence.</h2>
        </div>
        <p>Selected project materials are open to visitors. Original responses and working records stay protected.</p>
      </div>
      <div className="public-library-grid">
        {PUBLIC_RESOURCES.map((resource) => {
          const locked = resource.protected && !signedIn;
          return <Link key={resource.href} className="public-resource-card" to={locked ? '/login' : resource.href} aria-label={locked ? `${resource.title} — sign in required` : `Open ${resource.title}`}>
            <div className={`public-resource-art file-art-${resource.accent}`}>
              <span className="workspace-file-badge">{resource.badge}</span>
              <small>{locked ? 'SIGN-IN REQUIRED' : 'OPEN TO VISITORS'}</small>
            </div>
            <strong>{resource.title}{locked ? ' 🔒' : ''}</strong>
            <p>{resource.description}</p>
            <span className="workspace-card-open">{locked ? 'Request access →' : 'Open online →'}</span>
          </Link>;
        })}
      </div>
    </section>

    <div className="workspace-metrics">
      <div><span>Cloud files</span><strong>{loading ? '—' : signedIn ? files.length : 'Protected'}</strong></div>
      <div><span>Raw research runs</span><strong>{loading ? '—' : signedIn ? runs.length : 'Protected'}</strong></div>
      <div><span>Verified citations</span><strong>{loading ? '—' : signedIn ? audits.filter((audit) => audit.verification_status === 'verified').length : 'Protected'}</strong></div>
      <div><span>Protocol failures</span><strong className={runs.some((run) => run.protocol_status === 'failed') ? 'metric-warn' : ''}>{loading ? '—' : signedIn ? runs.filter((run) => run.protocol_status === 'failed').length : 'Protected'}</strong></div>
    </div>

    {loadError && <div className="error">Some workspace data could not be loaded: {loadError}</div>}

    <div className="workspace-shortcuts-head">
      <div className="workspace-tabs" role="tablist" aria-label="Research workspace categories">
        {(['recent', 'responses', 'audits', 'exports'] as Tab[]).map((value) => <button type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'selected' : ''} onClick={() => setTab(value)} key={value}>{value === 'recent' ? 'Recent' : value === 'responses' ? 'Raw responses' : value === 'audits' ? 'Citation audits' : 'Exports'}</button>)}
      </div>
      <label className="template-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search research files" /></label>
    </div>

    {!signedIn && !loading ? <div className="workspace-protected">
      <div className="workspace-protected-icon">⌕</div>
      <div><strong>Sign in to view your research files</strong><p>Your uploaded Word files, raw responses and audit packages are private and available after secure sign-in.</p></div>
      <Link className="workspace-primary-action" to="/login">Sign in →</Link>
    </div> : <div className="workspace-cards">
      {loading ? <div className="workspace-card-loading">Loading your research files…</div> : visibleFiles.length === 0 ? <div className="workspace-empty-card">
        <div className="workspace-card-art"><span>＋</span><small>RESEARCH CLOUD</small></div>
        <strong>No files in this view yet</strong>
        <p>Upload a Word file, raw response, audit or export and it will appear here.</p>
        <Link className="workspace-card-open" to="/files#cloud-upload">Upload a file →</Link>
      </div> : visibleFiles.slice(0, 8).map((file) => <button type="button" key={file.id} className="workspace-card workspace-file-card" onClick={() => openFile(file)} aria-label={`Open ${file.display_name} online`}>
        <div className={`workspace-card-art file-art-${fileAccent(file)}`}>
          <span className="workspace-file-badge">{fileBadge(file)}</span>
          <small>FILE #{file.file_number}</small>
        </div>
        <strong title={file.display_name}>{file.display_name}</strong>
        <p>{file.original_file_name} · {new Date(file.created_at).toLocaleDateString('en-GB')}</p>
        <span className="workspace-card-open">Open online →</span>
      </button>)}
    </div>}

    {openError && <div className="error workspace-open-error">{openError}</div>}

    <div className="my-documents-head">
      <div><h2>My research documents</h2><p>{signedIn ? `${files.length} cloud file${files.length === 1 ? '' : 's'} · ${runs.length} raw run${runs.length === 1 ? '' : 's'}` : 'Private workspace · sign in to access your files'}</p></div>
      <Link className="all-documents-link" to="/files">Open research cloud →</Link>
    </div>

    <div className="documents-panel">
      <div className="documents-toolbar"><button type="button" className={`document-filter ${tab === 'recent' ? 'active' : ''}`} onClick={() => setTab('recent')}>◷ &nbsp; Recent</button><div className="document-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter by name or type" /></div></div>
      <div className="document-table-head"><span>Name</span><span>Opened</span><span>Owner</span><span>Activity</span></div>
      {!signedIn ? <div className="documents-empty"><strong>Research files are protected</strong><span>Sign in to see uploaded documents and open them online.</span><Link to="/login">Sign in to research hub →</Link></div> : loading ? <div className="documents-empty">Loading your research workspace…</div> : visibleFiles.length === 0 ? <div className="documents-empty"><strong>No files in this view yet</strong><span>Upload a research file and it will appear here with its permanent number and SHA-256 receipt.</span><Link to="/files#cloud-upload">Upload your first file →</Link></div> : <div className="document-rows">{visibleFiles.slice(0, 12).map((file) => <button type="button" className="document-row" key={file.id} onClick={() => openFile(file)}>
        <div className="document-name"><span className={`document-file-icon file-icon-${fileAccent(file)}`}>{fileBadge(file)}</span><div><strong>{file.display_name}</strong><small>#{file.file_number} · {file.original_file_name}</small></div></div>
        <span>{new Date(file.created_at).toLocaleDateString('en-GB')}</span>
        <span>Research team</span>
        <span>{formatBytes(file.file_size)} · SHA-256</span>
      </button>)}</div>}
    </div>

    <div className="workspace-integrity"><span>✓</span><div><strong>Evidence integrity is active</strong><p>Original files and raw responses remain unchanged. Missing information stays missing.</p></div><code>SHA-256</code></div>
    {viewer && <FilePreviewModal file={viewer.file} previewUrl={viewer.url} onClose={() => setViewer(null)} />}
  </section>;
}
