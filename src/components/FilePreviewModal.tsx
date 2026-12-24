import { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import mammoth from 'mammoth';
import readXlsxFile from 'read-excel-file/browser';
import type { ResearchFile } from '../lib/types';
import { getPreviewKind } from '../lib/preview';
import './file-preview.css';
import './file-preview-office.css';

const MAX_SHEET_ROWS = 500;

type CellValue = string | number | boolean | Date | null;
interface Sheet { name: string; rows: CellValue[][]; truncated: boolean }

function displayCell(value: CellValue | undefined) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toLocaleDateString('en-GB');
  return String(value);
}

export default function FilePreviewModal({ file, previewUrl, onClose }: { file: ResearchFile; previewUrl: string; onClose: () => void }) {
  const [objectUrl, setObjectUrl] = useState('');
  const [text, setText] = useState('');
  const [html, setHtml] = useState('');
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const kind = getPreviewKind(file.original_file_name, file.mime_type);

  useEffect(() => {
    if (kind === 'unsupported') return;
    let active = true;
    let createdUrl = '';
    async function load() {
      setLoading(true);
      setError('');
      try {
        // previewUrl is a short-lived signed URL issued by Supabase Storage after the user is authenticated.
        const response = await fetch(previewUrl);
        if (!response.ok) throw new Error('The preview could not be loaded.');
        if (kind === 'text') {
          const value = await response.text();
          if (active) setText(value);
        } else if (kind === 'docx') {
          const result = await mammoth.convertToHtml({ arrayBuffer: await response.arrayBuffer() });
          if (active) setHtml(DOMPurify.sanitize(result.value));
        } else if (kind === 'xlsx') {
          const workbook = await readXlsxFile(await response.blob());
          const loaded: Sheet[] = workbook.map((entry) => ({
            name: entry.sheet,
            rows: entry.data.slice(0, MAX_SHEET_ROWS) as CellValue[][],
            truncated: entry.data.length > MAX_SHEET_ROWS,
          }));
          if (active) setSheets(loaded);
        } else {
          const blob = await response.blob();
          createdUrl = URL.createObjectURL(blob);
          if (active) setObjectUrl(createdUrl);
        }
      } catch (previewError) {
        if (active) setError(previewError instanceof Error ? previewError.message : 'The preview could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [previewUrl, kind]);

  // Download is a separate action: it fetches the original bytes unchanged and saves them under the original file name.
  const [downloadError, setDownloadError] = useState('');
  async function download() {
    setDownloadError('');
    try {
      const response = await fetch(previewUrl);
      if (!response.ok) throw new Error('The original file could not be downloaded.');
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.original_file_name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (downloadFailure) {
      setDownloadError(downloadFailure instanceof Error ? downloadFailure.message : 'The original file could not be downloaded.');
    }
  }

  return <div className="file-viewer-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="file-viewer" role="dialog" aria-modal="true" aria-label={`Preview ${file.display_name}`}>
      <header className="file-viewer-head"><div><p className="eyebrow">RESEARCH FILE #{file.file_number}</p><h2>{file.display_name}</h2><span>{file.original_file_name} · {file.mime_type || 'file'}</span></div><button className="viewer-close" onClick={onClose} aria-label="Close preview">×</button></header>
      <div className="file-viewer-body">
        {error && <div className="error">{error}</div>}
        {loading && !error && <p className="file-loading">Loading preview…</p>}
        {kind === 'text' && !error && !loading && <pre className="file-text-preview">{text}</pre>}
        {kind === 'pdf' && !error && objectUrl && <iframe className="file-pdf-preview" src={objectUrl} title={file.original_file_name} />}
        {kind === 'image' && !error && objectUrl && <img className="file-image-preview" src={objectUrl} alt={file.display_name} />}
        {kind === 'docx' && !error && !loading && <div className="file-docx-preview" dangerouslySetInnerHTML={{ __html: html }} />}
        {kind === 'xlsx' && !error && !loading && <div className="file-sheet-preview">
          {sheets.map((sheet) => <section key={sheet.name}>
            <h3>{sheet.name}</h3>
            <div className="file-sheet-scroll"><table>
              <tbody>{sheet.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{displayCell(cell)}</td>)}</tr>)}</tbody>
            </table></div>
            {sheet.truncated && <small>Showing the first {MAX_SHEET_ROWS} rows. Download the original for the complete sheet.</small>}
          </section>)}
        </div>}
        {kind === 'unsupported' && <div className="file-unsupported"><strong>Online preview is not available for this format.</strong><p>This original file is safely stored unchanged. Download it when you need to open it in a desktop application.</p></div>}
      </div>
      <footer className="file-viewer-foot"><code>SHA-256: {file.sha256}</code>{downloadError && <span className="error">{downloadError}</span>}<button className="outline-button" onClick={download}>Download original</button></footer>
    </section>
  </div>;
}
