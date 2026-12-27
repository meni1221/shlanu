import { gzipSync } from 'node:zlib';
import { matchCatalogItem, parsePriceFile, parseStoreConfig, rankBaskets } from './cheapest-basket';
import { CHAIN_FEEDS, latestChainPriceFullName, latestPriceFullName, nearestStores, parseStoresXml } from './cheapest-basket-feeds';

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
  it('ignores truncated one-letter catalog tokens, coupons and derived products', () => {
    const catalog = [
      { name: 'רוטב עגבניות מרוכז מ', price: 1.9 },
      { name: 'מטרנה מחית תפוח בננה', price: 5.5 },
      { name: 'קופון חבר מטרנה', price: 0.01 },
      { name: 'מטרנה שלב 3 700 גרם', price: 54.9 },
      { name: 'מטרנה אקסטרה שלב 1 700 גרם', price: 63.9 },
      { name: 'תן צאפ כריות בטעם ט', price: 3.9 },
      { name: 'טונה בשמן 140 גרם', price: 6.9 },
    ];
    expect(matchCatalogItem('מטרנה', catalog)?.price).toBe(54.9);
    expect(matchCatalogItem('טונה', catalog)?.name).toContain('טונה בשמן');
    expect(matchCatalogItem('טיטולים', catalog)).toBeNull();
  });
  it('keeps unmatched items in the per-item breakdown', () => {
    const stores = [{ config: { chain: 'A', store: 'One', address: 'x', latitude: 32.08, longitude: 34.83, priceFileUrl: 'https://example.com/a.gz' }, catalog: [{ name: 'חלב 3% 1 ליטר', price: 7 }], updatedAt: '2026-12-27T06:00:00.000Z' }];
    const ranked = rankBaskets(stores, [{ name: 'חלב' }, { name: 'טיטולים' }], 32.08, 34.83);
    expect(ranked[0].matchedItems).toBe(1);
    expect(ranked[0].items).toEqual([
      { name: 'חלב', matchedName: 'חלב 3% 1 ליטר', price: 7 },
      { name: 'טיטולים', matchedName: null, price: null },
    ]);
  });
  it('parses gzipped PriceFull XML', () => {
    const xml = '<Root><Items><Item><ItemName>חלב &amp; גבינה</ItemName><ItemPrice>9.90</ItemPrice></Item></Items></Root>';
    expect(parsePriceFile(gzipSync(xml))).toEqual([{ name: 'חלב & גבינה', price: 9.9 }]);
  });
  it('discovers stores nationwide from a Stores file and picks the nearest per chain', () => {
    const feed = CHAIN_FEEDS[0];
    const xml = `<Chain><SubChains><SubChain><SubChainID>1</SubChainID><Stores>
      <Store><StoreID>10</StoreID><StoreType>1</StoreType><StoreName>בני ברק</StoreName><Address>כהנמן 10</Address><City>6100</City></Store>
      <Store><StoreID>11</StoreID><StoreType>1</StoreType><StoreName>חיפה</StoreName><Address>הרצל 1</Address><City>4000</City></Store>
      <Store><StoreID>12</StoreID><StoreType>2</StoreType><StoreName>אונליין</StoreName><Address>x</Address><City>6100</City></Store>
    </Stores></SubChain></SubChains></Chain>`;
    const stores = parseStoresXml(xml, feed);
    expect(stores).toHaveLength(2);
    expect(stores[0].address).toContain('בני ברק');
    const nearest = nearestStores(stores, 32.09, 34.83);
    expect(nearest[0].storeId).toBe('010');
  });
  it('picks the latest PriceFull file for a store', () => {
    const store = { chainKey: 'rami-levy', chain: 'רמי לוי', store: 'x', address: 'y', latitude: 32, longitude: 34, priceFileUrl: '', storeId: '016', subChainId: '001' };
    expect(latestPriceFullName(['PriceFull7290058140886-001-016-20261226-001009.gz', 'PriceFull7290058140886-001-016-20261227-001009.gz', 'PriceFull7290058140886-001-017-20261227-001009.gz'], store)).toContain('20261227');
    expect(latestChainPriceFullName(['Stores7290103152017-000-20261227-153538.xml', 'PriceFull7290103152017-001-030-20261227-140501.gz'])).toContain('-030-');
  });
  it('rejects invalid store config', () => {
    expect(parseStoreConfig('nope')).toEqual([]);
    expect(parseStoreConfig('[{"chain":"A"}]')).toEqual([]);
  });
});
