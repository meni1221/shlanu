/**
 * True when the error is a leftover tab asking for a file from the previous
 * deploy: a new version went out, the old hashed chunk it wants is gone, and
 * the dynamic import fails. Nothing is broken — the page just needs a refresh
 * to pick up the new version, and the message should say exactly that.
 */
export function isStaleVersionError(error: Error): boolean {
  return (
    error.name === 'ChunkLoadError' ||
    /loading chunk|dynamically imported module|importing a module script failed/i.test(
      error.message,
    )
  );
}
