import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import type { ResearchFile } from '../lib/types';
import FilePreviewModal from './FilePreviewModal';
import './research-tools.css';

export default function ManuscriptPage() {
  const [files, setFiles] = useState<ResearchFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewer, setViewer] = useState<{ file: ResearchFile; url: string } | null>(null);

  useEffect(() => {
    supabase
      .from('research_files')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error: loadError }) => {
        if (loadError) setError(loadError.message);
        setFiles((data ?? []) as ResearchFile[]);
        setLoading(false);
      });
  }, []);

  // Manuscript evidence is the set of archived cloud files whose name or notes mention the manuscript.
  const manuscriptFiles = useMemo(() => files.filter((file) => `${file.display_name} ${file.original_file_name} ${file.description}`.toLowerCase().includes('manuscript')), [files]);

  async function openFile(file: ResearchFile) {
    setError('');
    const { data, error: signError } = await supabase.storage.from('research-files').createSignedUrl(file.storage_path, 300);
    if (signError || !data?.signedUrl) { setError(signError?.message ?? 'The file could not be opened.'); return; }
    setViewer({ file, url: data.signedUrl });
  }

  return <section className="research-tool-page">
    <div className="page-heading">
      <p className="eyebrow">RESEARCH MANUSCRIPT</p>
      <h1>Manuscript evidence trail</h1>
      <p>Manuscript drafts and supporting files archived in the research cloud appear here. Files are shown unchanged; the hub does not edit or summarise them.</p>
    </div>
    {error && <div className="error">{error}</div>}
    {loading ? <p>Loading manuscript files…</p> : manuscriptFiles.length === 0 ? <div className="empty">
      <h3>No manuscript files archived yet</h3>
      <p>Upload a manuscript file to the research cloud and include “manuscript” in its name or notes so it appears here.</p>
      <Link to="/files#cloud-upload">Go to the research cloud upload →</Link>
    </div> : <div className="file-list">
      {manuscriptFiles.map((file) => <div className="file-card" key={file.id}>
        <div className="file-number">#{file.file_number}</div>
        <div className="file-card-main"><strong>{file.display_name}</strong><span>{file.original_file_name} · {new Date(file.created_at).toLocaleString('en-GB')}</span><small>SHA-256: {file.sha256}</small></div>
        <button className="outline-button" type="button" onClick={() => openFile(file)}>View online</button>
      </div>)}
    </div>}
    {viewer && <FilePreviewModal file={viewer.file} previewUrl={viewer.url} onClose={() => setViewer(null)} />}
  </section>;
}
