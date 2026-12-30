import { useEffect, useState, type FormEvent } from 'react';
import Modal from '../../../../components/ui/Modal';
import type { ShoppingItem } from '../../../../lib/types';
import { t } from '../../../../lib/i18n';
import {
  isReceiptImageFile,
  matchReceiptItems,
  readReceipt,
} from '../../../../lib/receiptOcr';

export interface ShoppingExpense {
  amount: number;
  description: string;
  clearBought: boolean;
  removeItemIds: string[];
}

interface FinishShoppingModalProps {
  open: boolean;
  boughtItems: ShoppingItem[];
  allItems: ShoppingItem[];
  isPending: boolean;
  onClose: () => void;
  onSave: (expense: ShoppingExpense) => void;
}

const DESCRIPTION_MAX_LENGTH = 500;

const describeItems = (items: ShoppingItem[]): string => {
  const names = items.map((item) =>
    item.quantity ? `${item.name} (${item.quantity})` : item.name,
  );
  return t('קניות: {0}', [names.join(', ')]).slice(0, DESCRIPTION_MAX_LENGTH);
};

const FinishShoppingModal = ({
  open,
  boughtItems,
  allItems,
  isPending,
  onClose,
  onSave,
}: FinishShoppingModalProps) => {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [clearBought, setClearBought] = useState(true);
  const [ocrState, setOcrState] = useState<'idle' | 'reading' | 'failed'>('idle');
  const [matchedItems, setMatchedItems] = useState<ShoppingItem[]>([]);

  useEffect(() => {
    if (open) {
      setAmount('');
      setDescription(describeItems(boughtItems));
      setClearBought(true);
      setOcrState('idle');
      setMatchedItems([]);
    }
  }, [open, boughtItems]);

  const handleReceipt = async (file: File | undefined) => {
    if (!file) return;
    if (!isReceiptImageFile(file)) {
      setOcrState('failed');
      return;
    }
    setOcrState('reading');
    try {
      const { total, text } = await readReceipt(file);
      const matchedNames = new Set(matchReceiptItems(text, allItems.map((item) => item.name)));
      const matched = allItems.filter((item) => matchedNames.has(item.name));
      setMatchedItems(matched);
      if (matched.length) setDescription(describeItems(matched));
      if (total === null) {
        setOcrState('failed');
        return;
      }
      setAmount(String(total));
      setOcrState('idle');
    } catch {
      setOcrState('failed');
    }
  };

  const parsedAmount = Number(amount);
  const isValid = Number.isFinite(parsedAmount) && parsedAmount > 0;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    onSave({
      amount: parsedAmount,
      description: description.trim(),
      clearBought,
      removeItemIds: matchedItems.map((item) => item.id),
    });
  };

  return (
    <Modal
      open={open}
      title={t('סיימתם קניות')}
      onClose={onClose}
      footer={
        <>
          <button
            type="submit"
            form="finish-shopping-form"
            className="btn-primary btn-sm"
            disabled={isPending || !isValid}
          >
            {isPending ? t('שומר…') : t('הוסף לתקציב')}
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
            {t('דלג בלי לרשום')}
          </button>
        </>
      }
    >
      <form id="finish-shopping-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="finish-shopping-amount" className="label">
            {t('כמה יצא בקופה?')}
          </label>
          <input
            id="finish-shopping-amount"
            className="input"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="0"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            autoComplete="off"
            required
          />
          <p className="mt-1 text-xs text-ink-secondary">
            {t('הסכום מהקבלה, בקטגוריית סופר')}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <label
              className={`btn-secondary btn-sm inline-block ${
                ocrState === 'reading' ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              }`}
            >
              {ocrState === 'reading' ? t('קוראים את הקבלה…') : t('צילום קבלה')}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                disabled={ocrState === 'reading'}
                onChange={(event) => {
                  void handleReceipt(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </label>
            <label
              className={`btn-secondary btn-sm inline-block ${
                ocrState === 'reading' ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              }`}
            >
              {t('העלאה מהמכשיר')}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={ocrState === 'reading'}
                onChange={(event) => {
                  void handleReceipt(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </label>
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            {ocrState === 'failed'
              ? t('לא הצלחנו לקרוא את הסכום, אפשר להקליד אותו')
              : t('הקריאה מתבצעת במכשיר, התמונה לא נשלחת לשום מקום')}
          </p>
        </div>
        <div>
          <label htmlFor="finish-shopping-description" className="label">
            {t('תיאור ההוצאה')}
          </label>
          <textarea
            id="finish-shopping-description"
            className="input"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={DESCRIPTION_MAX_LENGTH}
          />
          <p className="mt-1 text-xs text-ink-secondary">
            {t('מולא אוטומטית מהמוצרים שנקנו')}
          </p>
        </div>
        {matchedItems.length > 0 && (
          <p className="text-xs text-ink-secondary">
            {t('נמצאו {0} מתוך {1} פריטים', [matchedItems.length, allItems.length])}
            {': '}
            {matchedItems.map((item) => item.name).join(', ')}
          </p>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={clearBought}
            onChange={(event) => setClearBought(event.target.checked)}
          />
          {t('לנקות את הפריטים שנקנו')}
        </label>
      </form>
    </Modal>
  );
};

export default FinishShoppingModal;
