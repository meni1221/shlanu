import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'crypto';

const tokenKey = (secret: string): Buffer =>
  createHash('sha256').update(`shlanu-google-calendar-token:${secret}`).digest();

/** AES-256-GCM, with a fresh IV per value. The secret is the OAuth client secret. */
export const encryptToken = (value: string, secret: string): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', tokenKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString('base64url'), tag.toString('base64url'), encrypted.toString('base64url')].join('.');
};

export const decryptToken = (payload: string, secret: string): string => {
  const [ivPart, tagPart, dataPart] = payload.split('.');
  if (!ivPart || !tagPart || !dataPart) {
    throw new Error('malformed encrypted token');
  }

  const decipher = createDecipheriv(
    'aes-256-gcm',
    tokenKey(secret),
    Buffer.from(ivPart, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
};

export interface GoogleOAuthState {
  familyId: string;
  userId: string;
  exp: number;
  nonceHash: string;
}

export const createOAuthNonce = (): string => randomBytes(32).toString('base64url');

export const hashOAuthNonce = (nonce: string): string =>
  createHash('sha256').update(`shlanu-google-calendar-nonce:${nonce}`).digest('base64url');

export const oauthNonceMatches = (nonce: string | undefined, nonceHash: string): boolean => {
  if (!nonce) return false;
  const expected = Buffer.from(nonceHash);
  const actual = Buffer.from(hashOAuthNonce(nonce));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

const stateSignature = (body: string, secret: string): string =>
  createHmac('sha256', secret).update(`shlanu-google-calendar-state:${body}`).digest('base64url');

export const signOAuthState = (state: GoogleOAuthState, secret: string): string => {
  const body = Buffer.from(JSON.stringify(state), 'utf8').toString('base64url');
  return `${body}.${stateSignature(body, secret)}`;
};

export const verifyOAuthState = (state: string, secret: string, now = Date.now()): GoogleOAuthState | null => {
  const [body, signature] = state.split('.');
  if (!body || !signature) return null;

  const expected = Buffer.from(stateSignature(body, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<GoogleOAuthState>;
    if (
      typeof parsed.familyId !== 'string' ||
      typeof parsed.userId !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= now ||
      typeof parsed.nonceHash !== 'string' ||
      !parsed.nonceHash
    ) {
      return null;
    }
    return {
      familyId: parsed.familyId,
      userId: parsed.userId,
      exp: parsed.exp,
      nonceHash: parsed.nonceHash,
    };
  } catch {
    return null;
  }
};
