import { gunzipSync } from 'node:zlib';
import { LOCALITIES } from './cheapest-basket-localities';
import { distanceKm, normalizeName, type BasketStoreConfig } from './cheapest-basket';

export interface DiscoveredStore extends BasketStoreConfig {
  chainKey: string;
  storeId: string;
  subChainId: string;
}

interface ChainFeed {
  key: string;
  chain: string;
  platform: 'cerberus' | 'shufersal';
  username?: string;
  storesFeed: boolean;
}

export const CHAIN_FEEDS: ChainFeed[] = [
  { key: 'shufersal', chain: 'שופרסל', platform: 'shufersal', storesFeed: true },
  { key: 'rami-levy', chain: 'רמי לוי', platform: 'cerberus', username: 'RamiLevi', storesFeed: false },
  { key: 'osher-ad', chain: 'אושר עד', platform: 'cerberus', username: 'osherad', storesFeed: false },
  { key: 'yochananof', chain: 'יוחננוף', platform: 'cerberus', username: 'yohananof', storesFeed: true },
  { key: 'tiv-taam', chain: 'טיב טעם', platform: 'cerberus', username: 'tivtaam', storesFeed: true },
  { key: 'fresh-market', chain: 'פרש מרקט', platform: 'cerberus', username: 'FreshMarket', storesFeed: true },
  { key: 'keshet', chain: 'קשת טעמים', platform: 'cerberus', username: 'Keshet', storesFeed: true },
];

// Rami Levy and Osher Ad publish PriceFull files but no usable Stores file
// (verified 2026-12-27: Rami Levy has none, Osher Ad's is empty), so their
// branches cannot be discovered from the official feeds yet. These verified
// branches are seeded until the chains publish a store list; every other
// chain is discovered nationwide from its official Stores file.
export const SEEDED_STORES: DiscoveredStore[] = [
  { chainKey: 'rami-levy', chain: 'רמי לוי', store: 'רמת גן איילון', address: 'מבצע קדש 66, בני ברק', latitude: 32.1015, longitude: 34.8312, priceFileUrl: '', storeId: '016', subChainId: '001' },
  { chainKey: 'osher-ad', chain: 'אושר עד', store: 'בני ברק', address: 'הקישון 11, בני ברק', latitude: 32.1046, longitude: 34.8306, priceFileUrl: '', storeId: '011', subChainId: '001' },
  { chainKey: 'rami-levy', chain: 'רמי לוי', store: 'תלפיות', address: 'האומן 15, ירושלים', latitude: 31.7508, longitude: 35.2163, priceFileUrl: '', storeId: '001', subChainId: '001' },
  { chainKey: 'osher-ad', chain: 'אושר עד', store: 'תלפיות', address: 'פייר קניג 26, ירושלים', latitude: 31.7527, longitude: 35.2139, priceFileUrl: '', storeId: '026', subChainId: '001' },
];

const localityByCode = new Map(LOCALITIES.map(([code, lat, lon, name]) => [code, { lat, lon, name }]));
const localityByName = new Map(LOCALITIES.map(([, lat, lon, name]) => [normalizeName(name), { lat, lon, name }]));

export const decodeFeedBuffer = (buffer: Buffer): string => {
  const raw = buffer[0] === 0x1f && buffer[1] === 0x8b ? gunzipSync(buffer) : buffer;
  if (raw[0] === 0xff && raw[1] === 0xfe) return raw.toString('utf16le');
  if (raw[1] === 0 && raw[3] === 0) return raw.toString('utf16le');
  return raw.toString('utf8').replace(/^\uFEFF/, '');
};

const tag = (block: string, name: string): string =>
  block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1]?.trim() ?? '';

export const parseStoresXml = (xml: string, feed: ChainFeed): DiscoveredStore[] => {
  const stores: DiscoveredStore[] = [];
  for (const sub of xml.matchAll(/<SubChain>([\s\S]*?)<\/SubChain>/g)) {
    const subChainId = (tag(sub[1], 'SubChainID') || '0').padStart(3, '0');
    for (const match of sub[1].matchAll(/<Store>([\s\S]*?)<\/Store>/g)) {
      const block = match[1];
      if (tag(block, 'StoreType') === '2') continue;
      const storeId = tag(block, 'StoreID').padStart(3, '0');
      const storeName = tag(block, 'StoreName');
      const address = tag(block, 'Address');
      const cityCode = Number(tag(block, 'City'));
      const locality = localityByCode.get(cityCode)
        ?? [...localityByName.entries()].find(([name]) => name.length > 2 && normalizeName(`${storeName} ${address}`).includes(name))?.[1];
      if (!storeId || !locality) continue;
      stores.push({
        chainKey: feed.key,
        chain: feed.chain,
        store: storeName || locality.name,
        address: [address, locality.name].filter(Boolean).join(', '),
        latitude: locality.lat,
        longitude: locality.lon,
        priceFileUrl: '',
        storeId,
        subChainId,
      });
    }
  }
  return stores;
};

export const nearestStores = (stores: DiscoveredStore[], latitude: number, longitude: number, maxStores = 6): DiscoveredStore[] => {
  const withDistance = stores
    .map((store) => ({ store, km: distanceKm(latitude, longitude, store.latitude, store.longitude) }))
    .sort((a, b) => a.km - b.km);
  for (const radius of [12, 25, 50]) {
    const inRadius = withDistance.filter(({ km }) => km <= radius);
    const chains = new Set(inRadius.map(({ store }) => store.chainKey));
    if (chains.size >= 3 || radius === 50) {
      const picked: DiscoveredStore[] = [];
      const perChain = new Map<string, number>();
      for (const { store } of inRadius) {
        const count = perChain.get(store.chainKey) ?? 0;
        if (count >= 2) continue;
        perChain.set(store.chainKey, count + 1);
        picked.push(store);
        if (picked.length >= maxStores) break;
      }
      return picked;
    }
  }
  return [];
};

export const latestPriceFullName = (names: string[], store: DiscoveredStore): string | null => {
  const matches = names.filter((name) => {
    const parts = name.match(/^PriceFull\d+-(\d+)-(\d+)-/);
    return parts && parts[2].padStart(3, '0') === store.storeId;
  });
  return matches.sort().at(-1) ?? null;
};

export const latestChainPriceFullName = (names: string[]): string | null =>
  names.filter((name) => /^PriceFull\d+-\d+-\d+-/.test(name)).sort().at(-1) ?? null;

const fetchText = async (url: string, init?: RequestInit): Promise<string> => {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(30000), headers: { 'User-Agent': 'Mozilla/5.0', ...(init?.headers ?? {}) } });
  if (!response.ok) throw new Error(`feed ${response.status}`);
  return response.text();
};

const csrfOf = (html: string): string => html.match(/name="csrftoken" content="([^"]+)"/)?.[1] ?? '';

interface CerberusSession { cookie: string; csrf: string }

const cerberusLogin = async (username: string): Promise<CerberusSession> => {
  const loginPage = await fetch('https://url.publishedprices.co.il/login', { signal: AbortSignal.timeout(30000), headers: { 'User-Agent': 'Mozilla/5.0' } });
  const cookie = (loginPage.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  const csrf = csrfOf(await loginPage.text());
  const login = await fetch('https://url.publishedprices.co.il/login/user', {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: { 'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie },
    body: new URLSearchParams({ username, password: '', csrftoken: csrf }),
    redirect: 'manual',
  });
  const sessionCookie = [...(login.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]), cookie].filter(Boolean).join('; ');
  const filePage = await fetchText('https://url.publishedprices.co.il/file', { headers: { Cookie: sessionCookie } });
  return { cookie: sessionCookie, csrf: csrfOf(filePage) };
};

const cerberusList = async (session: CerberusSession, search: string): Promise<string[]> => {
  const text = await fetchText('https://url.publishedprices.co.il/file/json/dir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: session.cookie },
    body: new URLSearchParams({ csrftoken: session.csrf, iDisplayLength: '100000', sSearch: search }),
  });
  const parsed = JSON.parse(text) as { aaData?: { name: string }[] };
  return (parsed.aaData ?? []).map((row) => row.name);
};

const cerberusDownload = async (session: CerberusSession, name: string): Promise<Buffer> => {
  const response = await fetch(`https://url.publishedprices.co.il/file/d/${encodeURIComponent(name)}`, {
    signal: AbortSignal.timeout(60000),
    headers: { 'User-Agent': 'Mozilla/5.0', Cookie: session.cookie },
  });
  if (!response.ok) throw new Error(`download ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
};

const shufersalLinks = async (catId: number, storeId = 0): Promise<string[]> => {
  const html = await fetchText(`https://prices.shufersal.co.il/FileObject/UpdateCategory?catID=${catId}&storeId=${storeId}`);
  return [...html.matchAll(/href="([^"]+\.gz[^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
};

const downloadUrl = async (url: string): Promise<Buffer> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000), headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!response.ok) throw new Error(`download ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
};

let directoryCache: { stores: DiscoveredStore[]; expiresAt: number } | null = null;

export const discoverStores = async (): Promise<DiscoveredStore[]> => {
  if (directoryCache && directoryCache.expiresAt > Date.now()) return directoryCache.stores;
  const perChain = await Promise.all(CHAIN_FEEDS.filter((feed) => feed.storesFeed).map(async (feed): Promise<DiscoveredStore[]> => {
    try {
      if (feed.platform === 'shufersal') {
        const links = await shufersalLinks(5);
        if (!links.length) return [];
        return parseStoresXml(decodeFeedBuffer(await downloadUrl(links[0])), feed);
      }
      const session = await cerberusLogin(feed.username!);
      const names = (await cerberusList(session, 'Stores')).sort();
      const latest = names.at(-1);
      if (!latest) return [];
      return parseStoresXml(decodeFeedBuffer(await cerberusDownload(session, latest)), feed);
    } catch {
      return [];
    }
  }));
  const stores = [...perChain.flat(), ...SEEDED_STORES];
  if (stores.length > SEEDED_STORES.length) {
    directoryCache = { stores, expiresAt: Date.now() + 24 * 60 * 60 * 1000 };
  }
  return stores;
};

export const fetchStoreCatalogBuffer = async (store: DiscoveredStore): Promise<Buffer | null> => {
  const feed = CHAIN_FEEDS.find((f) => f.key === store.chainKey);
  if (!feed) return null;
  try {
    if (feed.platform === 'shufersal') {
      const links = await shufersalLinks(2, Number(store.storeId));
      const byName = new Map(links.map((link) => [link.split('/').at(-1)?.split('?')[0] ?? '', link]));
      const latest = latestPriceFullName([...byName.keys()], store);
      return latest ? downloadUrl(byName.get(latest)!) : null;
    }
    const session = await cerberusLogin(feed.username!);
    const names = await cerberusList(session, 'PriceFull');
    const latest = latestPriceFullName(names, store) ?? latestChainPriceFullName(names);
    return latest ? cerberusDownload(session, latest) : null;
  } catch {
    return null;
  }
};
