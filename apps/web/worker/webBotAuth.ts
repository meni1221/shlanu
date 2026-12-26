/**
 * Web Bot Auth (IETF draft-ietf-webbotauth-httpsig-protocol +
 * http-message-signatures-directory) for Shlanu's own bot: the Cloudflare
 * Worker cron that calls the API (digest, reminders, Google sync).
 *
 * The public Ed25519 key is published as a signed JWK Set at
 * /.well-known/http-message-signatures-directory. The private half lives
 * only in the Worker secret WEB_BOT_AUTH_PRIVATE_JWK (a JWK JSON string);
 * it is never in the repository. Without the secret the directory still
 * serves the public key, unsigned, and outbound calls go unsigned — the
 * digest secret remains the API's gate either way.
 *
 * Rotation: generate a new Ed25519 pair, publish both public keys here for
 * an overlap window, switch the secret, then drop the old key.
 */

export const WEB_BOT_AUTH_PUBLIC_JWK = {
  kty: 'OKP',
  crv: 'Ed25519',
  x: 'uBudk-eHugFL3m-eWSqSqbc6y0k7Fh2wIhh9qD1Vt4g',
  kid: 'JsQO6caNZPgLKNVKQrZCRwfA8oe1QyMqN8dvb6mmfGk',
  nbf: 1797872400,
  exp: 1829408400,
} as const;

export const SIGNATURE_AGENT = 'https://shlanu.com';

const base64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const importPrivateKey = async (jwkJson: string): Promise<CryptoKey> => {
  const jwk = JSON.parse(jwkJson) as JsonWebKey;
  return crypto.subtle.importKey('jwk', jwk, { name: 'Ed25519' }, false, ['sign']);
};

const sign = async (privateJwkJson: string, signatureBase: string): Promise<string> => {
  const key = await importPrivateKey(privateJwkJson);
  const signature = await crypto.subtle.sign(
    { name: 'Ed25519' },
    key,
    new TextEncoder().encode(signatureBase),
  );
  return base64(new Uint8Array(signature));
};

const nonce = (): string => base64(crypto.getRandomValues(new Uint8Array(16)));

/**
 * RFC 9421 signature base for the components we cover. `lines` are the
 * covered component values in order; the @signature-params line repeats the
 * exact Signature-Input parameter string.
 */
const signatureBase = (lines: string[], params: string): string =>
  [...lines, `"@signature-params": ${params}`].join('\n');

/** Signed JWK Set directory response (one signature per published key). */
export const signatureDirectoryResponse = async (
  request: Request,
  privateJwkJson?: string,
): Promise<Response> => {
  const body = JSON.stringify({ keys: [WEB_BOT_AUTH_PUBLIC_JWK] });
  const accept = request.headers.get('Accept') ?? '';
  const wantsJson =
    accept.includes('application/json') &&
    !accept.includes('application/http-message-signatures-directory+json');
  const headers = new Headers({
    'Content-Type': wantsJson
      ? 'application/json'
      : 'application/http-message-signatures-directory+json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=3600',
  });
  if (privateJwkJson) {
    const url = new URL(request.url);
    const created = Math.floor(Date.now() / 1000);
    const params =
      `("@authority";req);alg="ed25519";keyid="${WEB_BOT_AUTH_PUBLIC_JWK.kid}";` +
      `nonce="${nonce()}";tag="http-message-signatures-directory";` +
      `created=${created};expires=${created + 300}`;
    const base = signatureBase([`"@authority";req: ${url.host}`], params);
    headers.set('Signature-Input', `sig1=${params}`);
    headers.set('Signature', `sig1=:${await sign(privateJwkJson, base)}:`);
  }
  return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers });
};

/**
 * Web Bot Auth headers for an outbound bot request: Signature-Agent plus an
 * RFC 9421 signature over @authority, @method, @path and signature-agent,
 * tagged web-bot-auth with a one-minute expiry.
 */
export const webBotAuthHeaders = async (
  privateJwkJson: string,
  method: string,
  target: URL,
): Promise<Record<string, string>> => {
  const created = Math.floor(Date.now() / 1000);
  const params =
    `("@authority" "@method" "@path" "signature-agent");alg="ed25519";` +
    `keyid="${WEB_BOT_AUTH_PUBLIC_JWK.kid}";nonce="${nonce()}";` +
    `tag="web-bot-auth";created=${created};expires=${created + 60}`;
  const base = signatureBase(
    [
      `"@authority": ${target.host}`,
      `"@method": ${method.toUpperCase()}`,
      `"@path": ${target.pathname}`,
      `"signature-agent": "${SIGNATURE_AGENT}"`,
    ],
    params,
  );
  return {
    'Signature-Agent': `"${SIGNATURE_AGENT}"`,
    'Signature-Input': `sig1=${params}`,
    Signature: `sig1=:${await sign(privateJwkJson, base)}:`,
  };
};
