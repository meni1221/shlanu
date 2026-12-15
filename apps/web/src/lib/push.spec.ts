import { describe, expect, it } from 'vitest';
import { urlBase64ToUint8Array } from './push';

describe('urlBase64ToUint8Array', () => {
  it('decodes a padded value', () => {
    // "AQAB" is the DER prefix of an RSA key: 1, 0, 1.
    expect(Array.from(urlBase64ToUint8Array('AQAB'))).toEqual([1, 0, 1]);
  });

  it('restores missing padding', () => {
    // "AQI" carries two bytes and needs two padding characters.
    expect(Array.from(urlBase64ToUint8Array('AQI'))).toEqual([1, 2]);
  });

  it('translates the URL-safe alphabet', () => {
    // "-_" are the URL-safe spellings of "+/".
    const decoded = urlBase64ToUint8Array('-_8');
    expect(Array.from(decoded)).toEqual([251, 255]);
  });

  it('reads a real VAPID key into 65 bytes', () => {
    const key =
      'BE32j94DZQ79F3yB8QJff8458vX3ELPcDyQ7cheFBEhcocV-1EASMEAWYKHVVNPnaj0ZsO9EuTFGFlLgZZXrGQ0';

    const bytes = urlBase64ToUint8Array(key);

    expect(bytes).toHaveLength(65);
    // An uncompressed P-256 point starts with 0x04.
    expect(bytes[0]).toBe(4);
  });
});
