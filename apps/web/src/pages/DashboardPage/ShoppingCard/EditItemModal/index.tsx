import { useEffect, useState, type FormEvent } from 'react';
import Modal from '../../../../components/ui/Modal';
import type { ShoppingItem } from '../../../../lib/types';
import { t } from '../../../../lib/i18n';

export interface ShoppingItemEdit {
  name: string;
  quantity: string | null;
}

interface EditItemModalProps {
  item: ShoppingItem | null;
  isPending: boolean;
  onClose: () => void;
  onSave: (item: ShoppingItem, edit: ShoppingItemEdit) => void;
}

const EditItemModal = ({ item, isPending, onClose, onSave }: EditItemModalProps) => {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');

  useEffect(() => {
    if (item) {
      setName(item.name);
      setQuantity(item.quantity ?? '');
    }
  }, [item]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!item || !name.trim()) return;
    onSave(item, { name: name.trim(), quantity: quantity.trim() || null });
  };

  return (
    <Modal
      open={Boolean(item)}
      title={t('עריכת פריט')}
      onClose={onClose}
      footer={
        <>
          <button
            type="submit"
            form="shopping-edit-form"
            className="btn-primary btn-sm"
            disabled={isPending || !name.trim()}
          >
            {isPending ? t('שומר…') : t('שמירת שינויים')}
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
            {t('ביטול')}
          </button>
        </>
      }
    >
      <form id="shopping-edit-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="shopping-edit-name" className="label">
            {t('שם הפריט')}
          </label>
          <input
            id="shopping-edit-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
            autoComplete="off"
            required
          />
        </div>
        <div>
          <label htmlFor="shopping-edit-quantity" className="label">
            {t('כמות (לא חובה)')}
          </label>
          <input
            id="shopping-edit-quantity"
            className="input"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            maxLength={40}
            autoComplete="off"
          />
        </div>
      </form>
    </Modal>
  );
};

export default EditItemModal;
