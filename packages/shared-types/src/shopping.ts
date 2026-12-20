// The family's shared shopping list.

/** One line on the family's shopping list. `quantity` is free text. */
export interface ShoppingItem {
  id: string;
  familyId: string;
  name: string;
  quantity?: string | null;
  isBought: boolean;
  boughtAt?: string | null;
  createdByUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}
