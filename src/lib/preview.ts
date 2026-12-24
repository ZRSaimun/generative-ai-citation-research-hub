export type PreviewKind = 'text' | 'pdf' | 'image' | 'docx' | 'xlsx' | 'unsupported';

const textExtensions = ['txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'log', 'xml', 'html', 'css'];
const imageExtensions = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
const docxMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const xlsxMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function fileExtension(originalName: string) {
  return originalName.split('.').pop()?.toLowerCase() ?? '';
}

/** Chooses the online preview strategy for an archived file. Legacy Office formats and archives are not previewed. */
export function getPreviewKind(originalName: string, mimeType: string): PreviewKind {
  const ext = fileExtension(originalName);
  const mime = mimeType.toLowerCase();
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mime === docxMime || ext === 'docx') return 'docx';
  if (mime === xlsxMime || ext === 'xlsx') return 'xlsx';
  if (mime.startsWith('image/') || imageExtensions.includes(ext)) return 'image';
  if (mime.startsWith('text/') || mime === 'application/json' || textExtensions.includes(ext)) return 'text';
  return 'unsupported';
}
