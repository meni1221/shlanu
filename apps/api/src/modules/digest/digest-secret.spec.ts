import { afterEach, describe, expect, it } from 'vitest';
import { isDigestRequestAuthorized, isSchedulerRequestAuthorized } from './digest-secret';

const original = process.env.DIGEST_SECRET;

afterEach(() => {
  if (original === undefined) delete process.env.DIGEST_SECRET;
  else process.env.DIGEST_SECRET = original;
});

describe('isDigestRequestAuthorized', () => {
  it('fails closed when the deployment never set a secret', () => {
    delete process.env.DIGEST_SECRET;

    expect(isDigestRequestAuthorized(undefined)).toBe(false);
    expect(isDigestRequestAuthorized('anything')).toBe(false);
  });

  it('demands the exact secret once one is configured', () => {
    process.env.DIGEST_SECRET = 's3cret';

    expect(isDigestRequestAuthorized('s3cret')).toBe(true);
    expect(isDigestRequestAuthorized('s3cres')).toBe(false);
    expect(isDigestRequestAuthorized('s3cret ')).toBe(false);
    expect(isDigestRequestAuthorized('')).toBe(false);
    expect(isDigestRequestAuthorized(undefined)).toBe(false);
  });

  it('treats an empty secret as missing and stays closed', () => {
    process.env.DIGEST_SECRET = '   ';

    expect(isDigestRequestAuthorized(undefined)).toBe(false);
  });
});

describe('isSchedulerRequestAuthorized', () => {
  it('stays closed until a secret is configured', () => {
    delete process.env.DIGEST_SECRET;

    expect(isSchedulerRequestAuthorized(undefined)).toBe(false);
    expect(isSchedulerRequestAuthorized('anything')).toBe(false);
  });

  it('demands the exact secret once one is configured', () => {
    process.env.DIGEST_SECRET = 's3cret';

    expect(isSchedulerRequestAuthorized('s3cret')).toBe(true);
    expect(isSchedulerRequestAuthorized('s3cres')).toBe(false);
    expect(isSchedulerRequestAuthorized(undefined)).toBe(false);
  });
});
