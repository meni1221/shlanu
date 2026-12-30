const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

interface TesseractGlobal {
  recognize: (
    image: File,
    languages: string,
    options: Record<string, unknown>,
  ) => Promise<{ data: { text: string } }>;
}

declare global {
  interface Window {
    Tesseract?: TesseractGlobal;
  }
}

let loader: Promise<TesseractGlobal> | null = null;

const loadTesseract = (): Promise<TesseractGlobal> => {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  loader ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TESSERACT_CDN;
    script.onload = () =>
      window.Tesseract ? resolve(window.Tesseract) : reject(new Error('OCR unavailable'));
    script.onerror = () => reject(new Error('OCR unavailable'));
    document.head.appendChild(script);
  });
  return loader;
};

const TOTAL_WORDS = ['סה"כ', 'סה״כ', 'לתשלום', 'סך הכל', 'total', 'amount due'];

const amountsIn = (line: string): number[] =>
  [...line.matchAll(/\d{1,3}(?:[.,]\d{3})*[.,]\d{2}|\d+[.,]\d{2}/g)]
    .map((match) => Number(match[0].replace(/,(?=\d{3}\b)/g, '').replace(',', '.')))
    .filter((value) => Number.isFinite(value) && value > 0 && value < 100000);

/**
 * Picks the receipt total from OCR text: a line naming the total wins,
 * otherwise the largest amount on the receipt.
 */
export const parseReceiptTotal = (text: string): number | null => {
  const lines = text.split('\n').filter((line) => line.trim());
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (TOTAL_WORDS.some((word) => lower.includes(word))) {
      const amounts = amountsIn(line);
      if (amounts.length) return Math.max(...amounts);
    }
  }
  const all = lines.flatMap(amountsIn);
  return all.length ? Math.max(...all) : null;
};

const STOP_WORDS = new Set(['של', 'עם', 'את', 'the', 'and', 'for']);

const wordsOf = (value: string): string[] =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word));

const sameWord = (left: string, right: string): boolean => {
  if (left === right) return true;
  let shared = 0;
  while (shared < Math.min(left.length, right.length) && left[shared] === right[shared]) {
    shared += 1;
  }
  return shared >= 4;
};

/**
 * Which of the given item names appear on the receipt. Every meaningful
 * word of a name must be found (a shared 4+ letter prefix counts, so
 * truncated receipt names still match), which keeps false matches rare:
 * the matched items are shown to the user before anything is removed.
 */
export const matchReceiptItems = (text: string, names: string[]): string[] => {
  const receiptWords = wordsOf(text);
  return names.filter((name) => {
    const words = wordsOf(name);
    return (
      words.length > 0 &&
      words.every((word) => receiptWords.some((receiptWord) => sameWord(word, receiptWord)))
    );
  });
};

const RECEIPT_IMAGE_EXTENSIONS = /\.(?:avif|bmp|gif|heic|heif|jpe?g|png|webp)$/i;

export const isReceiptImageFile = (file: Pick<File, 'name' | 'type'>): boolean =>
  file.type.startsWith('image/') || RECEIPT_IMAGE_EXTENSIONS.test(file.name);

export interface ReceiptReading {
  total: number | null;
  text: string;
}

/**
 * Reads a receipt photo entirely on the device. The OCR engine and its
 * Hebrew/English data are fetched once from a public CDN and cached by the
 * browser; the photo itself is never uploaded anywhere.
 */
export const readReceipt = async (file: File): Promise<ReceiptReading> => {
  const tesseract = await loadTesseract();
  const result = await tesseract.recognize(file, 'heb+eng', {});
  return { total: parseReceiptTotal(result.data.text), text: result.data.text };
};
