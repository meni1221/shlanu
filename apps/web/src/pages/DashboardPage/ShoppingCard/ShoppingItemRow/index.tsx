import { IconCheck, IconPencil, IconTrash } from '@tabler/icons-react';
import type { ShoppingItem } from '../../../../lib/types';
import { t } from '../../../../lib/i18n';

interface ShoppingItemRowProps {
  item: ShoppingItem;
  /** True while any change to the list is in flight. */
  isBusy: boolean;
  onToggle: (item: ShoppingItem) => void;
  onDelete: (item: ShoppingItem) => void;
  onEdit: (item: ShoppingItem) => void;
}

/** One shopping-list line: tick it off at the shelf, or remove it. */
const ShoppingItemRow = ({ item, isBusy, onToggle, onDelete, onEdit }: ShoppingItemRowProps) => {
  return (
    <li className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onToggle(item)}
        disabled={isBusy}
        aria-pressed={item.isBought}
        aria-label={
          item.isBought
            ? t('ביטול סימון {0} כנקנה', [item.name])
            : t('סימון {0} כנקנה', [item.name])
        }
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-4 border transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-forest-text focus-visible:ring-offset-2 disabled:opacity-50 ${
          item.isBought
            ? 'border-forest-text bg-forest text-white'
            : 'border-border bg-surface text-transparent hover:border-forest-text'
        }`}
      >
        <IconCheck className="h-4 w-4" />
      </button>

      <span
        className={`min-w-0 flex-1 truncate text-sm ${
          item.isBought ? 'text-ink-secondary line-through' : 'text-ink'
        }`}
      >
        {item.name}
        {item.quantity && <span className="text-ink-secondary"> · {item.quantity}</span>}
      </span>

      <button
        type="button"
        onClick={() => onEdit(item)}
        disabled={isBusy}
        aria-label={t('עריכת {0}', [item.name])}
        className="btn-ghost btn-sm shrink-0 text-forest-text"
      >
        <IconPencil className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => onDelete(item)}
        disabled={isBusy}
        aria-label={t('הסרת {0} מרשימת הקניות', [item.name])}
        className="btn-ghost btn-sm shrink-0 text-error"
      >
        <IconTrash className="h-4 w-4" />
      </button>
    </li>
  );
};

export default ShoppingItemRow;
