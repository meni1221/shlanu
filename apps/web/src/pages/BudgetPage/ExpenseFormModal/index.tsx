import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import CategoryPicker from '../../../components/ui/CategoryPicker';
import Modal from '../../../components/ui/Modal';
import { CURRENCY_LABELS, toDateInputValue } from '../../../lib/format';
import type { Currency, Expense, FamilyMember } from '../../../lib/types';
import { CURRENCIES, expenseSchema, type ExpenseFormData } from '../schemas';
import { t } from '../../../lib/i18n';

interface ExpenseFormModalProps {
  open: boolean;
  /** The expense being edited, or null/undefined for a new one. */
  expense?: Expense | null;
  /** The family currency a new expense starts on. */
  defaultCurrency: Currency;
  /** Family members an expense can be attributed to. */
  members: FamilyMember[];
  isPending: boolean;
  /** Mutation error, shown inline when it happened. */
  error: unknown;
  onClose: () => void;
  onSubmit: (values: ExpenseFormData) => void;
}

/** Dialog for recording one expense. */
const ExpenseFormModal = ({
  open,
  expense,
  defaultCurrency,
  members,
  isPending,
  error,
  onClose,
  onSubmit,
}: ExpenseFormModalProps) => {
  const form = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      category: '',
      amount: 0,
      currency: defaultCurrency,
      occurredAt: toDateInputValue(),
      description: '',
      spentByUserId: '',
    },
  });

  // A new expense starts blank, dated today, and on whoever is writing it
  // (changeable in the form). Editing starts from the expense itself.
  useEffect(() => {
    if (!open) return;
    if (expense) {
      form.reset({
        category: expense.category,
        amount: expense.amount,
        currency: expense.currency,
        occurredAt: toDateInputValue(new Date(expense.occurredAt)),
        description: expense.description ?? '',
        spentByUserId: expense.spentByUserId ?? '',
      });
    } else {
      form.reset({
        category: '',
        amount: 0,
        currency: defaultCurrency,
        occurredAt: toDateInputValue(),
        description: '',
        spentByUserId: members.find((member) => member.isYou)?.id ?? '',
      });
    }
  }, [open, expense, defaultCurrency, members, form]);

  const memberLabel = (member: FamilyMember) =>
    member.isYou ? t('{0} (אני)', [member.displayName]) : member.displayName;

  return (
    <Modal
      open={open}
      title={expense ? t('עריכת הוצאה') : t('הוצאה חדשה')}
      onClose={onClose}
      footer={
        <>
          <button
            type="submit"
            form="expense-form"
            className="btn-primary btn-sm"
            disabled={isPending}
          >
            {isPending ? t('שומר…') : t('שמירת הוצאה')}
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
            {t('ביטול')}
          </button>
        </>
      }
    >
      <form id="expense-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <Controller
          control={form.control}
          name="category"
          render={({ field }) => (
            <CategoryPicker
              id="expense-category"
              kind="expense"
              value={field.value}
              onChange={field.onChange}
              error={form.formState.errors.category?.message}
            />
          )}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="expense-amount" className="label">
              {t('סכום')}
            </label>
            <input
              id="expense-amount"
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              className={`input text-numeric ${form.formState.errors.amount ? 'input-error' : ''}`}
              {...form.register('amount')}
            />
            {form.formState.errors.amount && (
              <p className="mt-1 text-xs text-error">{form.formState.errors.amount.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="expense-currency" className="label">
              {t('מטבע')}
            </label>
            <select id="expense-currency" className="input" {...form.register('currency')}>
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>
                  {CURRENCY_LABELS[currency]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="expense-date" className="label">
              {t('תאריך')}
            </label>
            <input
              id="expense-date"
              type="date"
              className="input"
              {...form.register('occurredAt')}
            />
          </div>

          <div>
            <label htmlFor="expense-member" className="label">
              {t('מי הוציא?')}
            </label>
            <select id="expense-member" className="input" {...form.register('spentByUserId')}>
              <option value="">{t('לא משויך לאף אחד')}</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {memberLabel(member)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="expense-description" className="label">
            {t('תיאור')}
          </label>
          <input id="expense-description" className="input" {...form.register('description')} />
        </div>

        {Boolean(error) && (
          <p className="text-xs text-error" role="alert">
            {error instanceof Error ? error.message : t('שמירת ההוצאה נכשלה')}
          </p>
        )}
      </form>
    </Modal>
  );
};

export default ExpenseFormModal;
