import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decodeBase64Strict, prepareEvidence } from './evidenceHash';

const nodeSha256 = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');
const encoder = new TextEncoder();

describe('evidence hashing: no Markdown file attached', () => {
  it('hashes the UTF-8 response text, matching the known SHA-256 vector for "abc"', async () => {
    const evidence = await prepareEvidence({ responseText: 'abc' });
    expect(evidence.hash).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(evidence.hashedSource).toBe('response-text');
  });

  it('hashes non-ASCII response text as UTF-8 bytes', async () => {
    const text = 'Café — “quoted” 研究 ✓';
    const evidence = await prepareEvidence({ responseText: text, responseMarkdown: '' });
    expect(evidence.hash).toBe(nodeSha256(text));
    expect(evidence.responseMarkdown).toBe('');
  });
});

describe('evidence hashing: Markdown file attached', () => {
  const markdown = '\uFEFF# Heading\r\n\r\nCafé — 研究 ✓\r\n';
  const markdownBytes = encoder.encode(markdown);

  it('hashes the exact Markdown file bytes, not the response text', async () => {
    const evidence = await prepareEvidence({ responseText: 'different text', markdownBytes });
    expect(evidence.hash).toBe(nodeSha256(markdownBytes));
    expect(evidence.hash).not.toBe(nodeSha256('different text'));
    expect(evidence.hashedSource).toBe('markdown-file');
  });

  it('keeps the byte order mark and CRLF line endings in the stored Markdown text', async () => {
    const evidence = await prepareEvidence({ responseText: 'ignored', markdownBytes });
    expect(evidence.responseMarkdown).toBe(markdown);
  });

  it('gives the same hash whether the bytes came from a file or from base64 in an API payload', async () => {
    const fromFile = await prepareEvidence({ responseText: 'x', markdownBytes });
    const fromBase64 = await prepareEvidence({
      responseText: 'x',
      markdownBytes: decodeBase64Strict(Buffer.from(markdownBytes).toString('base64')),
    });
    expect(fromBase64.hash).toBe(fromFile.hash);
  });

  it('rejects an empty Markdown file', async () => {
    await expect(prepareEvidence({ responseText: 'x', markdownBytes: new Uint8Array() })).rejects.toThrow('empty');
  });

  it('rejects Markdown bytes that are not valid UTF-8 rather than hashing a lossy copy', async () => {
    await expect(prepareEvidence({ responseText: 'x', markdownBytes: new Uint8Array([0xff, 0xfe, 0x00]) })).rejects.toThrow('UTF-8');
  });
});

describe('base64 decoding for API payloads', () => {
  it('decodes canonical base64 exactly', () => {
    expect(Array.from(decodeBase64Strict('aGk='))).toEqual([104, 105]);
  });

  it('rejects malformed base64', () => {
    expect(() => decodeBase64Strict('aGk')).toThrow('base64');
    expect(() => decodeBase64Strict('a$Gk=')).toThrow('base64');
  });
});
