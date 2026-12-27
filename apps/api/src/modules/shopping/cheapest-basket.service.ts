import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { parsePriceFile, parseStoreConfig, rankBaskets, type BasketStoreConfig, type CatalogItem } from './cheapest-basket';
import { discoverStores, fetchStoreCatalogBuffer, nearestStores, type DiscoveredStore } from './cheapest-basket-feeds';

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_STORES = 6;
const cache = new Map<string, { catalog: CatalogItem[]; updatedAt: string; expiresAt: number }>();

@Injectable()
export class CheapestBasketService {
  constructor(private readonly prisma: PrismaService) {}
  async compare(familyId: string, latitude: number, longitude: number) {
    const roundedLat = Math.round(latitude * 100) / 100;
    const roundedLng = Math.round(longitude * 100) / 100;
    const items = await this.prisma.shoppingItem.findMany({ where: { familyId, isBought: false }, select: { name: true, quantity: true } });
    if (!items.length) return { data: { available: false, reason: 'empty-list', stores: [] } };
    const configured = parseStoreConfig(process.env.CHEAPEST_BASKET_STORES_JSON);
    const discovered = configured.length ? [] : nearestStores(await discoverStores(), roundedLat, roundedLng, MAX_STORES);
    const stores: (BasketStoreConfig | DiscoveredStore)[] = configured.length ? configured.slice(0, MAX_STORES) : discovered;
    if (!stores.length) return { data: { available: false, reason: 'not-configured', stores: [] } };
    const loaded = await Promise.all(stores.map(async (config) => {
      const cacheKey = 'chainKey' in config ? `${config.chainKey}:${config.storeId}` : config.priceFileUrl;
      const hit = cache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) return { config, catalog: hit.catalog, updatedAt: hit.updatedAt };
      try {
        const buffer = 'chainKey' in config
          ? await fetchStoreCatalogBuffer(config)
          : await fetch(config.priceFileUrl, { signal: AbortSignal.timeout(30000) }).then(async (r) => (r.ok ? Buffer.from(await r.arrayBuffer()) : null));
        if (!buffer) return hit ? { config, catalog: hit.catalog, updatedAt: hit.updatedAt } : null;
        const catalog = parsePriceFile(buffer);
        if (!catalog.length) return null;
        const updatedAt = new Date().toISOString();
        cache.set(cacheKey, { catalog, updatedAt, expiresAt: Date.now() + CACHE_TTL_MS });
        return { config, catalog, updatedAt };
      } catch { return null; }
    }));
    const ranked = rankBaskets(loaded.filter((s): s is NonNullable<typeof s> => Boolean(s)), items, roundedLat, roundedLng);
    return { data: { available: ranked.length > 0, reason: ranked.length ? null : 'no-matches', stores: ranked } };
  }
}
