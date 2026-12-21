import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyWebBotAuth } from './web-bot-auth';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const jwk = publicKey.export({ format: 'jwk' }) as { kty: string; crv: string; x: string };
const kid = createHash('sha256')
  .update(JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x }))
  .digest('base64url');
const publicJwk = { ...jwk, kid };

const signedRequest = (overrides: { expires?: number; path?: string } = {}) => {
  const created = 1_800_000_000;
  const expires = overrides.expires ?? created + 60;
  const params =
    `("@authority" "@method" "@path" "signature-agent");alg="ed25519";` +
    `keyid="${kid}";nonce="dGVzdA==";tag="web-bot-auth";created=${created};expires=${expires}`;
  const base = [
    '"@authority": shlanu.com',
    '"@method": POST',
    `"@path": ${overrides.path ?? '/api/v1/web-bot-auth/verify'}`,
    '"signature-agent": "https://shlanu.com"',
    `"@signature-params": ${params}`,
  ].join('\n');
  const signature = sign(null, Buffer.from(base), privateKey).toString('base64');
  return {
    method: 'POST',
    authority: 'shlanu.com',
    path: '/api/v1/web-bot-auth/verify',
    headers: {
      'signature-agent': '"https://shlanu.com"',
      'signature-input': `sig1=${params}`,
      signature: `sig1=:${signature}:`,
    },
  };
};

describe('verifyWebBotAuth', () => {
  it('accepts a genuine Ed25519 signature', () => {
    expect(verifyWebBotAuth(signedRequest(), publicJwk, 1_800_000_030)).toBe(true);
  });

  it('rejects a signature replayed onto another path', () => {
    const req = signedRequest({ path: '/api/v1/digest/run' });
    expect(verifyWebBotAuth(req, publicJwk, 1_800_000_030)).toBe(false);
  });

  it('rejects an expired signature', () => {
    const req = signedRequest({ expires: 1_800_000_010 });
    expect(verifyWebBotAuth(req, publicJwk, 1_800_000_030)).toBe(false);
  });

  it('rejects missing headers', () => {
    const req = { method: 'POST', authority: 'shlanu.com', path: '/x', headers: {} };
    expect(verifyWebBotAuth(req, publicJwk, 1_800_000_030)).toBe(false);
  });
});
