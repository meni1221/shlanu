export interface DownloadableFile {
  blob: Blob;
  filename: string;
}

/**
 * Hands a downloaded blob to the browser.
 *
 * Used by both exports: the account workbook and the budget's expense
 * workbook. The object URL is revoked on the next tick, after the click has
 * been handled — revoking it synchronously can cancel the download in some
 * browsers.
 */
export const saveFile = ({ blob, filename }: DownloadableFile): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
};
