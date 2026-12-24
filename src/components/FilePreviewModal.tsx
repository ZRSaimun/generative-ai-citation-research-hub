import { useEffect, useState } from 'react';
import type { ResearchFile } from '../lib/types';
import './file-preview.css';

type PreviewKind = 'text' | 'pdf' | 'image' | 'unsupported';

function extension(file: ResearchFile) {
  return file.original_file_name.split('.').pop()?.toLowerCase() ?? '';
}

function getKind(file: ResearchFile): PreviewKind {
  const ext = extension(file);
  if (file.mime_type === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (file.mime_type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return 'image';
  if (file.mime_type.startsWith('text/') || ['txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'log', 'xml', 'html', 'css'].includes(ext)) return 'text';
  return 'unsupported';
}

export default function FilePreviewModal({ file, previewUrl, onClose }: { file: ResearchFile; previewUrl: string; onClose: () => void }) {
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const kind = getKind(file);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    async function load() {
      try {
        const response = await fetch(previewUrl);
        if (!response.ok) throw new Error('The preview could not be loaded.');
        if (kind === 'text') {
          const value = await response.text();
          if (active) setText(value);
        } else {
          const blob = await response.blob();
          objectUrl = URL.createObjectURL(blob);
          if (active) setUrl(objectUrl);
        }
      } catch (previewError) {
        if (active) setError(previewError instanceof Error ? previewError.message : 'The preview could not be loaded.');
      }
    }
    if (kind !== 'unsupported') load();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewUrl, kind]);

  function download() {
    if (!previewUrl) return;
    const anchor = document.createElement('a');
    anchor.href = previewUrl;
    anchor.download = file.original_file_name;
    anchor.click();
  }

  return <div className="file-viewer-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="file-viewer" role="dialog" aria-modal="true" aria-label={`Preview ${file.display_name}`}>
      <header className="file-viewer-head"><div><p className="eyebrow">RESEARCH FILE #{file.file_number}</p><h2>{file.display_name}</h2><span>{file.original_file_name} · {file.mime_type || 'file'}</span></div><button className="viewer-close" onClick={onClose} aria-label="Close preview">×</button></header>
      <div className="file-viewer-body">
        {error && <div className="error">{error}</div>}
        {kind === 'text' && !error && <pre className="file-text-preview">{text || 'Loading preview…'}</pre>}
        {kind === 'pdf' && !error && (url ? <iframe className="file-pdf-preview" src={url} title={file.original_file_name} /> : <p>Loading PDF preview…</p>)}
        {kind === 'image' && !error && (url ? <img className="file-image-preview" src={url} alt={file.display_name} /> : <p>Loading image preview…</p>)}
        {kind === 'unsupported' && <div className="file-unsupported"><strong>Online preview is not available for this format.</strong><p>This original file is safely stored unchanged. Download it when you need to open it in Word, Excel, PowerPoint or another desktop application.</p></div>}
      </div>
      <footer className="file-viewer-foot"><code>SHA-256: {file.sha256}</code><button className="outline-button" onClick={download}>Download original</button></footer>
    </section>
  </div>;
}
