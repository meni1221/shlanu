import { describe, expect, it } from 'vitest';
import { signatureDirectoryResponse } from './webBotAuth';

describe('signature directory content negotiation', () => {
  it('serves application/json when the client asks for it', async () => {
    const res = await signatureDirectoryResponse(
      new Request('https://shlanu.com/.well-known/http-message-signatures-directory', {
        headers: { Accept: 'application/json' },
      }),
    );
    expect(res.headers.get('Content-Type')).toBe('application/json');
    const body = (await res.json()) as { keys: unknown[] };
    expect(body.keys).toHaveLength(1);
  });

  it('keeps the directory media type by default', async () => {
    const res = await signatureDirectoryResponse(
      new Request('https://shlanu.com/.well-known/http-message-signatures-directory'),
    );
    expect(res.headers.get('Content-Type')).toBe(
      'application/http-message-signatures-directory+json',
    );
  });
});
