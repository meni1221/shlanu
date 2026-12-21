import { createPublicKey, verify } from 'node:crypto';

/**
 * Web Bot Auth verification (RFC 9421 HTTP Message Signatures) for
 * Shlanu's own bot. The Worker cron signs its API calls; the public key is
 * published at https://shlanu.com/.well-known/http-message-signatures-directory
 * and mirrored here so the API can verify without a network fetch.
 * Rotation: publish the new key in the directory first, then update this
 * constant, then switch the Worker's signing secret.
 */
export const WEB_BOT_AUTH_PUBLIC_JWK = {
  kty: 'OKP',
  crv: 'Ed25519',
  x: 'uBudk-eHugFL3m-eWSqSqbc6y0k7Fh2wIhh9qD1Vt4g',
  kid: 'JsQO6caNZPgLKNVKQrZCRwfA8oe1QyMqN8dvb6mmfGk',
  nbf: 1797872400,
  exp: 1829408400,
} as const;

export interface WebBotAuthRequest {
  method: string;
  /** Host the request was addressed to (@authority). */
  authority: string;
  path: string;
  headers: Record<string, string | string[] | undefined>;
}

const header = (req: WebBotAuthRequest, name: string): string | undefined => {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : value;
};

/**
 * Verifies a `sig1` Web Bot Auth signature over
 * ("@authority" "@method" "@path" "signature-agent") with
 * tag="web-bot-auth", our keyid, and a live created/expires window.
 * Returns false for anything malformed — never throws on attacker input.
 */
export const verifyWebBotAuth = (
  req: WebBotAuthRequest,
  publicJwk: { kty: string; crv: string; x: string; kid: string } = WEB_BOT_AUTH_PUBLIC_JWK,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean => {
  try {
    const signatureAgent = header(req, 'signature-agent');
    const signatureInput = header(req, 'signature-input');
    const signature = header(req, 'signature');
    if (signatureAgent !== '"https://shlanu.com"' || !signatureInput || !signature) return false;

    const inputMatch = /^sig1=(\(.+)$/.exec(signatureInput.trim());
    const signatureMatch = /^sig1=:([A-Za-z0-9+/=]+):$/.exec(signature.trim());
    if (!inputMatch || !signatureMatch) return false;
    const params = inputMatch[1];

    if (!params.startsWith('("@authority" "@method" "@path" "signature-agent")')) return false;
    if (!params.includes(`keyid="${publicJwk.kid}"`)) return false;
    if (!params.includes('tag="web-bot-auth"')) return false;
    const created = Number(/created=(\d+)/.exec(params)?.[1]);
    const expires = Number(/expires=(\d+)/.exec(params)?.[1]);
    if (!created || !expires || expires < nowSeconds || created > nowSeconds + 60) return false;
    if (expires - created > 300) return false;

    const base = [
      `"@authority": ${req.authority}`,
      `"@method": ${req.method.toUpperCase()}`,
      `"@path": ${req.path}`,
      `"signature-agent": ${signatureAgent}`,
      `"@signature-params": ${params}`,
    ].join('\n');

    const key = createPublicKey({ key: publicJwk, format: 'jwk' });
    return verify(null, Buffer.from(base), key, Buffer.from(signatureMatch[1], 'base64'));
  } catch {
    return false;
  }
};
