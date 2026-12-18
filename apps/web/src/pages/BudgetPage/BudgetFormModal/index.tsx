import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Modal from '../../../components/ui/Modal';
import { CURRENCY_LABELS } from '../../../lib/format';
import type { Currency, FamilyMember } from '../../../lib/types';
import { CURRENCIES, budgetSchema, type BudgetFormData } from '../schemas';
import { t } from '../../../lib/i18n';

interface BudgetFormModalProps {
  open: boolean;
  /** The family currency a new budget starts on. */
  defaultCurrency: Currency;
  /** Family members a budget can be assigned to. */
  members: FamilyMember[];
  isPending: boolean;
  /** Mutation error, shown inline when it happened. */
  error: unknown;
  onClose: () => void;
  onSubmit: (values: BudgetFormData) => void;
}

/** Dialog for adding one budget, either shared or for one family member. */
const BudgetFormModal = ({
  open,
  defaultCurrency,
  members,
  isPending,
  error,
  onClose,
  onSubmit,
}: BudgetFormModalProps) => {
  const form = useForm<BudgetFormData>({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      name: '',
      amount: 0,
      period: 'MONTHLY',
      currency: defaultCurrency,
      memberUserId: '',
    },
  });

  // Every opening starts from a blank budget on the family currency.
  useEffect(() => {
    if (open) {
      form.reset({
        name: '',
        amount: 0,
        period: 'MONTHLY',
        currency: defaultCurrency,
        memberUserId: '',
      });
    }
  }, [open, defaultCurrency, form]);

  const memberLabel = (member: FamilyMember) =>
    member.isYou ? t('{0} (אני)', [member.displayName]) : member.displayName;

  return (
    <Modal
      open={open}
      title={t('תקציב חדש')}
      onClose={onClose}
      footer={
        <>
          <button
            type="submit"
            form="budget-form"
            className="btn-primary btn-sm"
            disabled={isPending}
          >
            {isPending ? t('יוצר…') : t('יצירת תקציב')}
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
            {t('ביטול')}
          </button>
        </>
      }
    >
      <form id="budget-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="budget-name" className="label">
            {t('שם התקציב')}
          </label>
          <input
            id="budget-name"
            className={`input ${form.formState.errors.name ? 'input-error' : ''}`}
            placeholder={t('מזון, בילויים, חינוך…')}
            {...form.register('name')}
          />
          {form.formState.errors.name && (
            <p className="mt-1 text-xs text-error">{form.formState.errors.name.message}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="budget-amount" className="label">
              {t('סכום')}
            </label>
            <input
              id="budget-amount"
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
            <label htmlFor="budget-currency" className="label">
              {t('מטבע')}
            </label>
            <select id="budget-currency" className="input" {...form.register('currency')}>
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
            <label htmlFor="budget-period" className="label">
              {t('תקופה')}
            </label>
            <select id="budget-period" className="input" {...form.register('period')}>
              <option value="MONTHLY">{t('חודשי')}</option>
              <option value="YEARLY">{t('שנתי')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="budget-member" className="label">
              {t('שייך ל')}
            </label>
            <select id="budget-member" className="input" {...form.register('memberUserId')}>
              <option value="">{t('תקציב משותף למשפחה')}</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {memberLabel(member)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {Boolean(error) && (
          <p className="text-xs text-error" role="alert">
            {error instanceof Error ? error.message : t('יצירת התקציב נכשלה')}
          </p>
        )}
      </form>
    </Modal>
  );
};

export default BudgetFormModal;
