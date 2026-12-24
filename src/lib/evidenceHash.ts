/**
 * Shared evidence hashing rules used by the browser upload form and the API ingestion route.
 *
 * - If a Markdown file is attached, immutable_hash is the SHA-256 of the file's exact bytes.
 * - Otherwise immutable_hash is the SHA-256 of the UTF-8 encoding of response_text.
 *
 * The attached Markdown text is decoded strictly (UTF-8, BOM kept) so the stored text matches the bytes that were hashed.
 */

export interface EvidenceInput {
  responseText: string;
  /** Exact bytes of an attached Markdown file, or null/undefined when none is attached. */
  markdownBytes?: Uint8Array | null;
  /** Markdown text supplied in the form when no file is attached. */
  responseMarkdown?: string;
}

export interface PreparedEvidence {
  hash: string;
  responseMarkdown: string;
  hashedSource: 'markdown-file' | 'response-text';
}

const utf8Encoder = new TextEncoder();
const strictUtf8Decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function toHex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(bytes: Uint8Array) {
  return toHex(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
}

/** Decodes canonical base64 and rejects anything that would silently alter the bytes. */
export function decodeBase64Strict(value: string): Uint8Array {
  if (value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    throw new Error('The Markdown file is not valid base64.');
  }
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

export async function prepareEvidence(input: EvidenceInput): Promise<PreparedEvidence> {
  if (input.markdownBytes) {
    const bytes = input.markdownBytes;
    if (bytes.byteLength === 0) throw new Error('The attached Markdown file is empty.');
    let text: string;
    try {
      text = strictUtf8Decoder.decode(bytes);
    } catch {
      throw new Error('The attached Markdown file must be UTF-8 text.');
    }
    return { hash: await sha256Hex(bytes), responseMarkdown: text, hashedSource: 'markdown-file' };
  }
  return {
    hash: await sha256Hex(utf8Encoder.encode(input.responseText)),
    responseMarkdown: input.responseMarkdown ?? '',
    hashedSource: 'response-text',
  };
}
