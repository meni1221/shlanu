import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconShoppingCart } from '@tabler/icons-react';
import { api } from '../../../lib/api';
import { useToast } from '../../../hooks/useToast';
import type { ListResponse, ShoppingItem } from '../../../lib/types';
import AddItemForm from './AddItemForm';
import ShoppingItemRow from './ShoppingItemRow';
import EditItemModal, { type ShoppingItemEdit } from './EditItemModal';
import FinishShoppingModal, { type ShoppingExpense } from './FinishShoppingModal';
import { t } from '../../../lib/i18n';

const fetchItems = async (): Promise<ShoppingItem[]> => {
  const response = await api.get<ListResponse<ShoppingItem>>('/api/v1/shopping');
  return response.data;
};

/**
 * The family shopping list, on the overview screen where it is seen daily.
 *
 * Unlike the other cards it owns its data instead of receiving it from the
 * dashboard payload: it is the one card people write to, and realtime events
 * (`shopping-item:*`) invalidate its query so a partner ticking items off at
 * the supermarket updates this screen live.
 */
const ShoppingCard = () => {
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();

  const {
    data: items = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['shopping'],
    queryFn: fetchItems,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['shopping'] });
  const reportError = (fallback: string) => (mutationError: unknown) => {
    toast.error(mutationError instanceof Error ? mutationError.message : fallback);
  };

  const addItem = useMutation({
    mutationFn: (name: string) => api.post('/api/v1/shopping', { name }),
    onSuccess: refresh,
    onError: reportError(t('הוספת הפריט נכשלה')),
  });

  const toggleItem = useMutation({
    mutationFn: (item: ShoppingItem) =>
      api.patch(`/api/v1/shopping/${item.id}`, { isBought: !item.isBought }),
    onSuccess: refresh,
    onError: reportError(t('עדכון הפריט נכשל')),
  });

  const editItem = useMutation({
    mutationFn: ({ item, edit }: { item: ShoppingItem; edit: ShoppingItemEdit }) =>
      api.patch(`/api/v1/shopping/${item.id}`, edit),
    onSuccess: () => {
      setEditingItem(null);
      void refresh();
    },
    onError: reportError(t('עדכון הפריט נכשל')),
  });

  const deleteItem = useMutation({
    mutationFn: (item: ShoppingItem) => api.del(`/api/v1/shopping/${item.id}`),
    onSuccess: refresh,
    onError: reportError(t('הסרת הפריט נכשלה')),
  });

  const clearBought = useMutation({
    mutationFn: () => api.post('/api/v1/shopping/clear-bought'),
    onSuccess: () => {
      void refresh();
      toast.success(t('הפריטים שנקנו נוקו מהרשימה'));
    },
    onError: reportError(t('ניקוי הרשימה נכשל')),
  });

  const finishShopping = useMutation({
    mutationFn: async (expense: ShoppingExpense) => {
      await api.post('/api/v1/budget/expenses', {
        amount: expense.amount,
        currency: 'ILS',
        category: t('סופר'),
        description: expense.description || undefined,
        occurredAt: new Date().toISOString(),
      });
      await Promise.all(
        expense.removeItemIds.map((id) => api.del(`/api/v1/shopping/${id}`)),
      );
      if (expense.clearBought) {
        await api.post('/api/v1/shopping/clear-bought');
      }
    },
    onSuccess: () => {
      setIsFinishing(false);
      void refresh();
      void queryClient.invalidateQueries({ queryKey: ['budget'] });
      toast.success(t('ההוצאה נוספה'));
    },
    onError: reportError(t('רישום ההוצאה נכשל')),
  });

  const boughtItems = items.filter((item) => item.isBought);
  const boughtCount = boughtItems.length;
  const isBusy =
    toggleItem.isPending ||
    editItem.isPending ||
    deleteItem.isPending ||
    clearBought.isPending ||
    finishShopping.isPending;

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title flex items-center gap-2">
          <IconShoppingCart className="h-5 w-5 text-forest-text" aria-hidden="true" />
          {t('רשימת קניות')}
        </h2>
        {items.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsFinishing(true)}
              disabled={isBusy}
              className="btn-primary btn-sm disabled:opacity-50"
            >
              {t('סיימתי קניות')}
            </button>
            {boughtCount > 0 && (
            <button
              type="button"
              onClick={() => clearBought.mutate()}
              disabled={isBusy}
              className="text-xs text-forest-text hover:underline disabled:opacity-50"
            >
              {t('ניקוי שנקנו ({0})', [boughtCount])}
            </button>
            )}
          </div>
        )}
      </div>

      <AddItemForm isAdding={addItem.isPending} onAdd={(name) => addItem.mutate(name)} />

      {isLoading ? (
        <p className="mt-3 text-sm text-ink-secondary">{t('טוען את הרשימה…')}</p>
      ) : error ? (
        <p className="mt-3 text-sm text-error" role="alert">
          {t('טעינת רשימת הקניות נכשלה')}
        </p>
      ) : items.length ? (
        <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto">
          {items.map((item) => (
            <ShoppingItemRow
              key={item.id}
              item={item}
              isBusy={isBusy}
              onToggle={(target) => toggleItem.mutate(target)}
              onDelete={(target) => deleteItem.mutate(target)}
              onEdit={setEditingItem}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-ink-secondary">
          {t('הרשימה ריקה — הוסיפו את הפריט הראשון')}
        </p>
      )}

      <FinishShoppingModal
        open={isFinishing}
        boughtItems={boughtItems}
        allItems={items}
        isPending={finishShopping.isPending}
        onClose={() => setIsFinishing(false)}
        onSave={(expense) => finishShopping.mutate(expense)}
      />

      <EditItemModal
        item={editingItem}
        isPending={editItem.isPending}
        onClose={() => setEditingItem(null)}
        onSave={(item, edit) => editItem.mutate({ item, edit })}
      />
    </div>
  );
};

export default ShoppingCard;
