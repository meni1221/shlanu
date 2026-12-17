import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { ShoppingService } from './shopping.service';

interface Row {
  id: string;
  familyId: string;
  name: string;
  quantity: string | null;
  isBought: boolean;
  boughtAt: Date | null;
  createdByUserId: string | null;
  createdAt: Date;
}

/** A tiny in-memory stand-in for the shopping_items table. */
const buildService = () => {
  const rows: Row[] = [];
  let nextId = 1;

  const realtime = {
    emitShoppingItemCreated: vi.fn(),
    emitShoppingItemUpdated: vi.fn(),
    emitShoppingItemDeleted: vi.fn(),
    emitShoppingListCleared: vi.fn(),
  };

  const prisma = {
    shoppingItem: {
      findMany: vi.fn(async ({ where }: { where: { familyId: string } }) =>
        rows
          .filter((row) => row.familyId === where.familyId)
          .sort(
            (a, b) =>
              Number(a.isBought) - Number(b.isBought) ||
              a.createdAt.getTime() - b.createdAt.getTime()
          )
      ),
      create: vi.fn(async ({ data }: { data: Partial<Row> }) => {
        const row: Row = {
          id: `item${nextId++}`,
          familyId: data.familyId ?? '',
          name: data.name ?? '',
          quantity: data.quantity ?? null,
          isBought: false,
          boughtAt: null,
          createdByUserId: data.createdByUserId ?? null,
          createdAt: new Date(nextId),
        };
        rows.push(row);
        return row;
      }),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; familyId: string };
          data: Partial<Row>;
        }) => {
          const row = rows.find((entry) => entry.id === where.id && entry.familyId === where.familyId);
          if (!row) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        }
      ),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = rows.find((entry) => entry.id === where.id);
        if (!row) throw new Error('not found');
        return row;
      }),
      deleteMany: vi.fn(
        async ({ where }: { where: { id?: string; familyId: string; isBought?: boolean } }) => {
          const before = rows.length;
          for (let index = rows.length - 1; index >= 0; index -= 1) {
            const row = rows[index];
            const matches =
              row.familyId === where.familyId &&
              (where.id === undefined || row.id === where.id) &&
              (where.isBought === undefined || row.isBought === where.isBought);
            if (matches) rows.splice(index, 1);
          }
          return { count: before - rows.length };
        }
      ),
    },
  };

  const service = new ShoppingService(
    prisma as unknown as PrismaService,
    realtime as unknown as RealtimeGateway
  );
  return { service, rows, realtime };
};

describe('ShoppingService', () => {
  it('adds an item, trims it, and broadcasts to the family', async () => {
    const { service, realtime } = buildService();

    const result = await service.createItem('fam1', 'owner', { name: '  חלב  ', quantity: ' 2 ' });

    expect(result.data).toMatchObject({ name: 'חלב', quantity: '2', isBought: false });
    expect(realtime.emitShoppingItemCreated).toHaveBeenCalledWith('fam1', result.data);
  });

  it('lists still-to-buy items before bought ones', async () => {
    const { service } = buildService();
    const milk = await service.createItem('fam1', 'owner', { name: 'חלב' });
    await service.createItem('fam1', 'owner', { name: 'לחם' });
    await service.updateItem('fam1', milk.data.id, { isBought: true });

    const list = await service.getFamilyItems('fam1');

    expect(list.data.map((item) => item.name)).toEqual(['לחם', 'חלב']);
    expect(list.data[1].boughtAt).toBeInstanceOf(Date);
  });

  it('un-marking bought clears the bought timestamp', async () => {
    const { service } = buildService();
    const milk = await service.createItem('fam1', 'owner', { name: 'חלב' });
    await service.updateItem('fam1', milk.data.id, { isBought: true });

    const result = await service.updateItem('fam1', milk.data.id, { isBought: false });

    expect(result.data.isBought).toBe(false);
    expect(result.data.boughtAt).toBeNull();
  });

  it('keeps another family out: update and delete read as not found', async () => {
    const { service, rows } = buildService();
    const milk = await service.createItem('fam1', 'owner', { name: 'חלב' });

    await expect(
      service.updateItem('fam2', milk.data.id, { isBought: true })
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.deleteItem('fam2', milk.data.id)).rejects.toBeInstanceOf(
      NotFoundException
    );
    expect(rows).toHaveLength(1);
    expect((await service.getFamilyItems('fam2')).data).toHaveLength(0);
  });

  it('clears only the bought items of this family', async () => {
    const { service, realtime } = buildService();
    const milk = await service.createItem('fam1', 'owner', { name: 'חלב' });
    await service.createItem('fam1', 'owner', { name: 'לחם' });
    const other = await service.createItem('fam2', 'outsider', { name: 'ביצים' });
    await service.updateItem('fam1', milk.data.id, { isBought: true });
    await service.updateItem('fam2', other.data.id, { isBought: true });

    const result = await service.clearBoughtItems('fam1');

    expect(result).toEqual({ success: true, cleared: 1 });
    expect((await service.getFamilyItems('fam1')).data.map((item) => item.name)).toEqual(['לחם']);
    expect((await service.getFamilyItems('fam2')).data).toHaveLength(1);
    expect(realtime.emitShoppingListCleared).toHaveBeenCalledWith('fam1');
  });
});
