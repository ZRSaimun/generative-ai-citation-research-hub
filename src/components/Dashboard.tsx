import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { sha256 } from '../lib/hash';
import type { ResearchFile, ResearchRun } from '../lib/types';
import FilePreviewModal from './FilePreviewModal';
import './dashboard.css';
import './dashboard-premium.css';

type Tab = 'recent' | 'responses' | 'audits' | 'exports';

const shortcutCards = [
  { icon: '◉', title: 'Raw AI responses', description: 'Preserve complete platform responses exactly as received.', tab: 'responses' as Tab },
  { icon: '⌘', title: 'Prompt bank', description: 'Work with the frozen P01–P40 benchmark prompt structure.', tab: 'recent' as Tab },
  { icon: '✓', title: 'Citation audits', description: 'Review DOI verification and claim-support evidence.', tab: 'audits' as Tab },
  { icon: '⇩', title: 'Export packages', description: 'Prepare JSON, CSV, JSONL and workbook-compatible data.', tab: 'exports' as Tab },
  { icon: '▤', title: 'Research manuscript', description: 'Keep the evidence trail connected to the final study.', tab: 'recent' as Tab },
  { icon: '◌', title: 'Collection protocol', description: 'Follow the rules for genuine, reproducible collection.', tab: 'recent' as Tab },
];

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

const allowedExtensions = ['pdf', 'txt', 'md', 'csv', 'json', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'zip'];
const MAX_FILE_SIZE = 50 * 1024 * 1024;
function safeName(name: string) { return name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 180) || 'research-file'; }

export default function Dashboard() {
  const [files, setFiles] = useState<ResearchFile[]>([]);
  const [runs, setRuns] = useState<ResearchRun[]>([]);
  const [audits, setAudits] = useState<Array<{ verification_status: string }>>([]);
  const [tab, setTab] = useState<Tab>('recent');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [viewer, setViewer] = useState<{ file: ResearchFile; url: string } | null>(null);
  const [quickFile, setQuickFile] = useState<File | null>(null);
  const [quickName, setQuickName] = useState('');
  const [quickNotes, setQuickNotes] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickError, setQuickError] = useState('');
  const [quickInputKey, setQuickInputKey] = useState(0);

  useEffect(() => {
    async function loadWorkspace() {
      const [{ data: fileData }, { data: runData }, { data: auditData }] = await Promise.all([
        supabase.from('research_files').select('*').order('created_at', { ascending: false }),
        supabase.from('research_runs').select('*').order('created_at', { ascending: false }),
        supabase.from('citation_audits').select('verification_status'),
      ]);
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
    const { data, error } = await supabase.storage.from('research-files').createSignedUrl(file.storage_path, 300);
    if (error || !data?.signedUrl) { setQuickError(error?.message ?? 'The file could not be opened.'); return; }
    setViewer({ file, url: data.signedUrl });
  }

  function selectQuickFile(file: File | null) {
    setQuickError('');
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (file.size > MAX_FILE_SIZE) { setQuickError('Files must be 50 MB or smaller.'); return; }
    if (!allowedExtensions.includes(ext)) { setQuickError('This file type is not supported.'); return; }
    setQuickFile(file); setQuickName(file.name.replace(/\.[^.]+$/, '')); setQuickOpen(true);
  }

  async function uploadQuickFile(event: React.FormEvent) {
    event.preventDefault();
    if (!quickFile || !quickName.trim()) { setQuickError('Choose a file and give it a clear research name.'); return; }
    setQuickBusy(true); setQuickError('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Sign in before uploading research files.');
      const hash = await sha256(await quickFile.arrayBuffer());
      const path = `${user.id}/${crypto.randomUUID()}-${safeName(quickFile.name)}`;
      const { error: uploadError } = await supabase.storage.from('research-files').upload(path, quickFile, { contentType: quickFile.type || 'application/octet-stream', upsert: false });
      if (uploadError) throw uploadError;
      const { data, error: insertError } = await supabase.from('research_files').insert({ display_name: quickName.trim(), original_file_name: quickFile.name, mime_type: quickFile.type || 'application/octet-stream', file_size: quickFile.size, storage_path: path, sha256: hash, description: quickNotes.trim(), uploaded_by: user.id }).select('*').single();
      if (insertError) { await supabase.storage.from('research-files').remove([path]); throw insertError; }
      setFiles((current) => [data as ResearchFile, ...current]); setQuickFile(null); setQuickName(''); setQuickNotes(''); setQuickOpen(false); setQuickInputKey((key) => key + 1);
    } catch (uploadError) { setQuickError(uploadError instanceof Error ? uploadError.message : 'The file could not be uploaded.'); }
    finally { setQuickBusy(false); }
  }

  return <section className="workspace-dashboard">
    <div className="workspace-welcome">
      <p className="workspace-kicker">YOUR RESEARCH WORKSPACE</p>
      <h1>Welcome to your<br /><span>Research Hub.</span></h1>
      <p className="workspace-subtitle">A focused place to collect, preserve and inspect every piece of evidence for <em>Verify Before You Trust.</em></p>
    </div>

    <div className="workspace-actions">
      <label className="workspace-primary-action" htmlFor="dashboard-file-picker"><span>＋</span> Upload a file<input key={quickInputKey} id="dashboard-file-picker" type="file" hidden onChange={(event) => selectQuickFile(event.target.files?.[0] ?? null)} /></label>
      <Link className="workspace-secondary-action" to="/upload"><span>＋</span> Add raw AI response</Link>
    </div>

    <div className="workspace-metrics"><div><span>Cloud files</span><strong>{loading ? '—' : files.length}</strong></div><div><span>Raw research runs</span><strong>{loading ? '—' : runs.length}</strong></div><div><span>Verified citations</span><strong>{loading ? '—' : audits.filter((audit) => audit.verification_status === 'verified').length}</strong></div><div><span>Protocol failures</span><strong className={runs.some((run) => run.protocol_status === 'failed') ? 'metric-warn' : ''}>{loading ? '—' : runs.filter((run) => run.protocol_status === 'failed').length}</strong></div></div>

    <div className="workspace-shortcuts-head">
      <div className="workspace-tabs" role="tablist" aria-label="Research workspace categories">
        <button className={tab === 'recent' ? 'selected' : ''} onClick={() => setTab('recent')}>Recent</button>
        <button className={tab === 'responses' ? 'selected' : ''} onClick={() => setTab('responses')}>Raw responses</button>
        <button className={tab === 'audits' ? 'selected' : ''} onClick={() => setTab('audits')}>Citation audits</button>
        <button className={tab === 'exports' ? 'selected' : ''} onClick={() => setTab('exports')}>Exports</button>
      </div>
      <label className="template-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search research files" /></label>
    </div>

    <div className="workspace-cards">
      {shortcutCards.map((card) => <button key={card.title} className="workspace-card" onClick={() => setTab(card.tab)}>
        <div className="workspace-card-art"><span>{card.icon}</span><small>RESEARCH HUB</small></div>
        <strong>{card.title}</strong>
        <p>{card.description}</p>
      </button>)}
    </div>

    <div className="my-documents-head">
      <div><h2>My research documents</h2><p>{files.length} cloud file{files.length === 1 ? '' : 's'} · {runs.length} raw run{runs.length === 1 ? '' : 's'}</p></div>
      <Link className="all-documents-link" to="/files">Open research cloud →</Link>
    </div>

    <div className="documents-panel">
      <div className="documents-toolbar"><div className="document-filter active">◷ &nbsp; Recent</div><div className="document-filter">☆ &nbsp; Favourites</div><div className="document-filter">♧ &nbsp; Shared with me</div><div className="document-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter by name or type" /></div></div>
      <div className="document-table-head"><span>Name</span><span>Opened</span><span>Owner</span><span>Activity</span></div>
      {loading ? <div className="documents-empty">Loading your research workspace…</div> : visibleFiles.length === 0 ? <div className="documents-empty"><strong>No files in this view yet</strong><span>Upload a research file and it will appear here with its permanent number and SHA-256 receipt.</span><Link to="/files">Upload your first file →</Link></div> : <div className="document-rows">{visibleFiles.slice(0, 12).map((file) => <button className="document-row" key={file.id} onClick={() => openFile(file)}>
        <div className="document-name"><span className="document-file-icon">{file.original_file_name.toLowerCase().endsWith('.pdf') ? 'PDF' : 'DOC'}</span><div><strong>{file.display_name}</strong><small>#{file.file_number} · {file.original_file_name}</small></div></div>
        <span>{new Date(file.created_at).toLocaleDateString('en-GB')}</span>
        <span>Research team</span>
        <span>{formatBytes(file.file_size)} · SHA-256</span>
      </button>)}</div>}
    </div>

    <div className="workspace-integrity"><span>✓</span><div><strong>Evidence integrity is active</strong><p>Original files and raw responses remain unchanged. Missing information stays missing.</p></div><code>SHA-256</code></div>
    {quickOpen && <div className="file-viewer-backdrop" role="presentation"><form className="quick-upload-modal" onSubmit={uploadQuickFile}><p className="eyebrow">QUICK CLOUD UPLOAD</p><h2>Save this research file</h2><p className="quick-file-name">{quickFile?.name}</p><label>Research file name<input value={quickName} onChange={(event) => setQuickName(event.target.value)} maxLength={200} /></label><label>Notes <span className="hint">optional</span><textarea value={quickNotes} onChange={(event) => setQuickNotes(event.target.value)} maxLength={2000} placeholder="What is this file used for?" /></label>{quickError && <div className="error">{quickError}</div>}<div className="quick-upload-actions"><button type="button" className="outline-button" onClick={() => { setQuickOpen(false); setQuickFile(null); }}>Cancel</button><button className="primary" type="submit" disabled={quickBusy}>{quickBusy ? 'Hashing and uploading…' : 'Upload original file'}</button></div></form></div>}
    {viewer && <FilePreviewModal file={viewer.file} previewUrl={viewer.url} onClose={() => setViewer(null)} />}
  </section>;
}
