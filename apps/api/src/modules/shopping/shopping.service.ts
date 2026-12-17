import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateShoppingItemDto, UpdateShoppingItemDto } from './dto/index';
import { RealtimeGateway } from '../realtime/realtime.gateway';

/**
 * The family's shopping list.
 *
 * Every query is scoped by `familyId`, so an id from another family reads as
 * "not found" — the same answer a deleted item gives. Bought items sink to
 * the bottom and stay there until someone clears them: two people shopping
 * from the same list need to see what was already picked up.
 */
@Injectable()
export class ShoppingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async getFamilyItems(familyId: string) {
    const items = await this.prisma.shoppingItem.findMany({
      where: { familyId },
      // Still to buy first, oldest first within each group — the order the
      // list was written in is the order it gets shopped in.
      orderBy: [{ isBought: 'asc' }, { createdAt: 'asc' }],
    });

    return { data: items };
  }

  async createItem(familyId: string, userId: string, data: CreateShoppingItemDto) {
    const item = await this.prisma.shoppingItem.create({
      data: {
        familyId,
        name: data.name.trim(),
        quantity: data.quantity?.trim() || null,
        createdByUserId: userId,
      },
    });

    this.realtime.emitShoppingItemCreated(familyId, item);

    return { data: item };
  }

  async updateItem(familyId: string, itemId: string, data: UpdateShoppingItemDto) {
    const update: Prisma.ShoppingItemUncheckedUpdateInput = {};

    if (data.name !== undefined) update.name = data.name.trim();
    if (data.quantity !== undefined) update.quantity = data.quantity?.trim() || null;
    if (data.isBought !== undefined) {
      update.isBought = data.isBought;
      update.boughtAt = data.isBought ? new Date() : null;
    }

    const { count } = await this.prisma.shoppingItem.updateMany({
      where: { id: itemId, familyId },
      data: update,
    });

    if (count === 0) {
      throw new NotFoundException('פריט הקניות לא נמצא');
    }

    const item = await this.prisma.shoppingItem.findUniqueOrThrow({ where: { id: itemId } });
    this.realtime.emitShoppingItemUpdated(familyId, item);

    return { data: item };
  }

  async deleteItem(familyId: string, itemId: string) {
    const { count } = await this.prisma.shoppingItem.deleteMany({
      where: { id: itemId, familyId },
    });
    if (count === 0) {
      throw new NotFoundException('פריט הקניות לא נמצא');
    }

    this.realtime.emitShoppingItemDeleted(familyId, itemId);

    return { success: true };
  }

  /** Empties the bought half of the list after a shop. */
  async clearBoughtItems(familyId: string) {
    const { count } = await this.prisma.shoppingItem.deleteMany({
      where: { familyId, isBought: true },
    });

    if (count > 0) {
      this.realtime.emitShoppingListCleared(familyId);
    }

    return { success: true, cleared: count };
  }
}
