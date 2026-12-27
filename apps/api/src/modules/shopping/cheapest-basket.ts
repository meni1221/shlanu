import { gunzipSync } from 'node:zlib';

export interface BasketStoreConfig { chain: string; store: string; address: string; latitude: number; longitude: number; priceFileUrl: string; }
export interface CatalogItem { name: string; price: number; }
export interface BasketItemInput { name: string; quantity?: string | null; }
export interface StoreBasket { chain: string; store: string; address: string; distanceKm: number; total: number; matchedItems: number; totalItems: number; updatedAt: string; navigationUrl: string; items: { name: string; matchedName: string | null; price: number | null }[]; }

export const normalizeName = (value: string): string => value.toLowerCase().replace(/["'׳״]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const STOP_WORDS = new Set(['של', 'את', 'עם', 'על', 'אל', 'מן', 'מה', 'זה', 'או', 'גם', 'לא', 'כל', 'יש', 'אין']);
const DERIVED_WORDS = new Set(['רוטב', 'מרק', 'סלט', 'מחית', 'דייסה', 'דייסת', 'חטיף', 'קמח', 'מגבוני', 'מגבונים', 'אטריות', 'פירורי', 'מועך', 'מברשת', 'שקיות', 'קופון', 'תמצית', 'נקטר', 'מיץ', 'רסק', 'מרוסקות', 'חתוכות', 'מיובשות', 'ריבה', 'ריבת', 'שוקולד', 'עוגיות', 'עוגת', 'סירופ', 'ידיים', 'לידיים', 'לאסלה', 'אסלה', 'תפוחים', 'יין', 'שמפו', 'ביצי']);
const tokens = (value: string): string[] => normalizeName(value).split(' ').filter((t) => t.length > 1 && !STOP_WORDS.has(t));
const commonPrefix = (a: string, b: string): number => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i += 1; return i; };
const tokenMatches = (a: string, b: string): boolean => a === b || (commonPrefix(a, b) >= 4 && commonPrefix(a, b) >= Math.min(a.length, b.length) - 2);
export const matchCatalogItem = (wanted: string, catalog: CatalogItem[]): CatalogItem | null => {
  const wantedTokens = tokens(wanted);
  if (!wantedTokens.length) return null;
  const candidates: { item: CatalogItem; matched: number; derived: number; starts: number }[] = [];
  for (const item of catalog) {
    if (item.price < 1) continue;
    const catalogTokens = tokens(item.name);
    if (catalogTokens.includes('קופון')) continue;
    const matched = wantedTokens.filter((t) => catalogTokens.some((c) => tokenMatches(t, c))).length;
    const firstMatched = catalogTokens.some((c) => tokenMatches(wantedTokens[0], c));
    if (!matched || (!firstMatched && matched / wantedTokens.length < 0.5)) continue;
    const derived = catalogTokens.some((c) => DERIVED_WORDS.has(c) && !wantedTokens.includes(c)) ? 1 : 0;
    const starts = catalogTokens.length && tokenMatches(wantedTokens[0], catalogTokens[0]) ? 1 : 0;
    candidates.push({ item, matched, derived, starts });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.matched - a.matched || a.derived - b.derived || b.starts - a.starts);
  const top = candidates.filter((c) => c.matched === candidates[0].matched && c.derived === candidates[0].derived && c.starts === candidates[0].starts);
  top.sort((a, b) => a.item.price - b.item.price);
  return top[Math.floor((top.length - 1) / 2)].item;
};
export const distanceKm = (aLat: number, aLng: number, bLat: number, bLng: number): number => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat); const dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 10) / 10;
};
export const rankBaskets = (stores: { config: BasketStoreConfig; catalog: CatalogItem[]; updatedAt: string }[], items: BasketItemInput[], latitude: number, longitude: number): StoreBasket[] =>
  stores.map(({ config, catalog, updatedAt }) => {
    const priced = items.map((item) => { const hit = matchCatalogItem(item.name, catalog); return { name: item.name, matchedName: hit?.name ?? null, price: hit?.price ?? null }; });
    const matched = priced.filter((i) => i.price !== null);
    return { chain: config.chain, store: config.store, address: config.address, distanceKm: distanceKm(latitude, longitude, config.latitude, config.longitude), total: Math.round(matched.reduce((s, i) => s + (i.price ?? 0), 0) * 100) / 100, matchedItems: matched.length, totalItems: items.length, updatedAt, navigationUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${config.chain} ${config.store} ${config.address}`)}`, items: priced };
  }).filter((s) => s.matchedItems > 0).sort((a, b) => b.matchedItems - a.matchedItems || a.total - b.total || a.distanceKm - b.distanceKm);

const decodeXml = (value: string): string => value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
export const parsePriceFullXml = (xml: string): CatalogItem[] => {
  const items: CatalogItem[] = [];
  for (const block of xml.matchAll(/<Item>([\s\S]*?)<\/Item>/g)) {
    const name = block[1].match(/<ItemName>([\s\S]*?)<\/ItemName>/)?.[1];
    const price = Number(block[1].match(/<ItemPrice>([\s\S]*?)<\/ItemPrice>/)?.[1]);
    if (name && Number.isFinite(price) && price > 0) items.push({ name: decodeXml(name.trim()), price });
  }
  return items;
};
export const parsePriceFile = (buffer: Buffer): CatalogItem[] => {
  const raw = buffer[0] === 0x1f && buffer[1] === 0x8b ? gunzipSync(buffer) : buffer;
  const xml = raw[1] === 0 && raw[3] === 0 ? raw.toString('utf16le') : raw.toString('utf8');
  return parsePriceFullXml(xml);
};
export const parseStoreConfig = (raw: string | undefined): BasketStoreConfig[] => {
  if (!raw) return [];
  try { const parsed = JSON.parse(raw) as BasketStoreConfig[]; return Array.isArray(parsed) ? parsed.filter((s) => s.chain && s.store && s.priceFileUrl?.startsWith('https://') && Number.isFinite(s.latitude) && Number.isFinite(s.longitude)) : []; } catch { return []; }
};
