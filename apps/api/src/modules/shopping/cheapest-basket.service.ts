import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { parsePriceFile, parseStoreConfig, rankBaskets, type CatalogItem } from './cheapest-basket';

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_STORES = 12;
const cache = new Map<string, { catalog: CatalogItem[]; updatedAt: string; expiresAt: number }>();

@Injectable()
export class CheapestBasketService {
  constructor(private readonly prisma: PrismaService) {}
  async compare(familyId: string, latitude: number, longitude: number) {
    const roundedLat = Math.round(latitude * 100) / 100;
    const roundedLng = Math.round(longitude * 100) / 100;
    const stores = parseStoreConfig(process.env.CHEAPEST_BASKET_STORES_JSON).slice(0, MAX_STORES);
    if (!stores.length) return { data: { available: false, reason: 'not-configured', stores: [] } };
    const items = await this.prisma.shoppingItem.findMany({ where: { familyId, isBought: false }, select: { name: true, quantity: true } });
    if (!items.length) return { data: { available: false, reason: 'empty-list', stores: [] } };
    const loaded = await Promise.all(stores.map(async (config) => {
      const hit = cache.get(config.priceFileUrl);
      if (hit && hit.expiresAt > Date.now()) return { config, catalog: hit.catalog, updatedAt: hit.updatedAt };
      try {
        const response = await fetch(config.priceFileUrl, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const catalog = parsePriceFile(Buffer.from(await response.arrayBuffer()));
        const updatedAt = new Date().toISOString();
        cache.set(config.priceFileUrl, { catalog, updatedAt, expiresAt: Date.now() + CACHE_TTL_MS });
        return { config, catalog, updatedAt };
      } catch { return null; }
    }));
    const ranked = rankBaskets(loaded.filter((s): s is NonNullable<typeof s> => Boolean(s)), items, roundedLat, roundedLng);
    return { data: { available: ranked.length > 0, reason: ranked.length ? null : 'no-matches', stores: ranked } };
  }
}
