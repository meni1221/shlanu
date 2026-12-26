export const REPRESENTATIONS = [
  'text/html',
  'text/markdown',
  'text/plain',
  'application/json',
] as const;

export type Representation = (typeof REPRESENTATIONS)[number];

export interface AcceptEntry {
  type: string;
  quality: number;
  index: number;
}

export const parseAccept = (header: string | null): AcceptEntry[] => {
  if (!header) return [];
  const entries: AcceptEntry[] = [];
  header.split(',').forEach((part, index) => {
    const [rawType, ...params] = part.split(';').map((piece) => piece.trim());
    const type = rawType.toLowerCase();
    if (!/^[\w.+-]+\/([\w.+-]+|\*)$/.test(type) && type !== '*/*') return;
    let quality = 1;
    for (const param of params) {
      const match = /^q\s*=\s*([0-9]*\.?[0-9]+)$/i.exec(param);
      if (match) quality = Math.min(1, Math.max(0, Number(match[1])));
    }
    entries.push({ type, quality, index });
  });
  return entries;
};

const specificity = (entryType: string, offered: string): number => {
  if (entryType === offered) return 2;
  if (entryType === '*/*') return 0;
  const [entryMain, entrySub] = entryType.split('/');
  const [offeredMain] = offered.split('/');
  return entrySub === '*' && entryMain === offeredMain ? 1 : -1;
};

export interface MatchQuality {
  quality: number;
  index: number;
}

export const matchQuality = (entries: AcceptEntry[], offered: string): MatchQuality => {
  let best: MatchQuality & { specificity: number } = { quality: 0, index: Infinity, specificity: -1 };
  for (const entry of entries) {
    const level = specificity(entry.type, offered);
    if (level < 0) continue;
    if (
      level > best.specificity ||
      (level === best.specificity && entry.quality > best.quality)
    ) {
      best = { quality: entry.quality, index: entry.index, specificity: level };
    }
  }
  return { quality: best.quality, index: best.index };
};

export const preferredRepresentation = (header: string | null): Representation => {
  const entries = parseAccept(header);
  if (entries.length === 0) return 'text/html';
  const ranked = REPRESENTATIONS.map((type, order) => ({
    type,
    order,
    ...matchQuality(entries, type),
  }))
    .filter((candidate) => candidate.quality > 0)
    .sort(
      (a, b) =>
        b.quality - a.quality || a.index - b.index || a.order - b.order,
    );
  return ranked[0]?.type ?? 'text/html';
};
