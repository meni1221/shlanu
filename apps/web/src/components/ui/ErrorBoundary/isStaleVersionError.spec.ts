import { describe, expect, it } from 'vitest';
import { isStaleVersionError } from './isStaleVersionError';

describe('isStaleVersionError', () => {
  it('recognises a chunk that vanished in a new deploy', () => {
    const chunk = new Error('Loading chunk 123 failed.');
    chunk.name = 'ChunkLoadError';
    expect(isStaleVersionError(chunk)).toBe(true);
    expect(
      isStaleVersionError(
        new Error(
          'Failed to fetch dynamically imported module: https://shlanu.com/assets/TasksPage-abc.js',
        ),
      ),
    ).toBe(true);
    expect(
      isStaleVersionError(new Error('Importing a module script failed.')),
    ).toBe(true);
  });

  it('leaves ordinary render errors alone', () => {
    expect(isStaleVersionError(new Error('Cannot read properties of undefined'))).toBe(
      false,
    );
  });
});
