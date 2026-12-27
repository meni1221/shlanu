import { gzipSync } from 'node:zlib';
import { matchCatalogItem, parsePriceFile, parseStoreConfig, rankBaskets } from './cheapest-basket';

describe('cheapest basket', () => {
  it('matches Hebrew item names and ranks by coverage then total', () => {
    const stores = [
      { config: { chain: 'A', store: 'One', address: 'x', latitude: 32.08, longitude: 34.83, priceFileUrl: 'https://example.com/a.gz' }, catalog: [{ name: 'חלב תנובה 3% 1 ליטר', price: 7 }, { name: 'ביצים L 12 יחידות', price: 14 }], updatedAt: '2026-12-27T06:00:00.000Z' },
      { config: { chain: 'B', store: 'Two', address: 'y', latitude: 32.09, longitude: 34.84, priceFileUrl: 'https://example.com/b.gz' }, catalog: [{ name: 'חלב 3%', price: 6 }], updatedAt: '2026-12-27T06:00:00.000Z' },
    ];
    const ranked = rankBaskets(stores, [{ name: 'חלב' }, { name: 'ביצים' }], 32.08, 34.83);
    expect(ranked[0].chain).toBe('A');
    expect(ranked[0].total).toBe(21);
    expect(matchCatalogItem('טונה', stores[0].catalog)).toBeNull();
  });
  it('parses gzipped PriceFull XML', () => {
    const xml = '<Root><Items><Item><ItemName>חלב &amp; גבינה</ItemName><ItemPrice>9.90</ItemPrice></Item></Items></Root>';
    expect(parsePriceFile(gzipSync(xml))).toEqual([{ name: 'חלב & גבינה', price: 9.9 }]);
  });
  it('rejects invalid store config', () => {
    expect(parseStoreConfig('nope')).toEqual([]);
    expect(parseStoreConfig('[{"chain":"A"}]')).toEqual([]);
  });
});
