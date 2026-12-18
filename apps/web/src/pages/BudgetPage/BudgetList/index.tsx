import { IconWallet } from '@tabler/icons-react';
import DeleteButton from '../../../components/ui/DeleteButton';
import EmptyState from '../../../components/ui/EmptyState';
import { formatCurrency } from '../../../lib/format';
import type { Budget, FamilyMember } from '../../../lib/types';
import { t } from '../../../lib/i18n';

interface BudgetListProps {
  budgets: Budget[];
  /** Family members, to show whose budget each row is. */
  members: FamilyMember[];
  /** A deletion is in flight, so every delete button waits. */
  isDeleting: boolean;
  onCreate: () => void;
  onDelete: (id: string) => void;
}

/** The budgets the family set up, each in its own currency. */
const BudgetList = ({ budgets, members, isDeleting, onCreate, onDelete }: BudgetListProps) => {
  const memberName = (id: string | null | undefined) =>
    members.find((member) => member.id === id)?.displayName;

  return (
    <div className="mb-6">
      <h2 className="section-title mb-3">{t(t('תקציבים'))}</h2>

      {budgets.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={IconWallet}
            title={t(t('אין תקציבים'))}
            description={t(t('הגדירו תקציב חודשי כדי לעקוב אחרי ההוצאות'))}
            action={
              <button type="button" className="btn-primary btn-sm" onClick={onCreate}>
                <IconWallet className="h-4 w-4" />
                {t(t('תקציב חדש'))}
              </button>
            }
          />
        </div>
      ) : (
        <ul className="space-y-2">
          {budgets.map((budget) => {
            const owner = budget.memberUserId ? memberName(budget.memberUserId) : null;
            return (
              <li key={budget.id} className="card flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-sm font-medium text-ink">{budget.name}</p>
                  <p className="text-xs text-ink-secondary">
                    {budget.period === 'MONTHLY' ? t(t('חודשי')) : t(t('שנתי'))}
                    {budget.memberUserId && <> · {owner ?? t(t('בן/בת משפחה'))}</>}
                  </p>
                </div>
                <span className="text-numeric text-sm font-semibold text-ink">
                  {formatCurrency(budget.amount, budget.currency)}
                </span>
                <DeleteButton
                  itemLabel={t(t('התקציב "{0}"'), [budget.name])}
                  disabled={isDeleting}
                  onConfirm={() => onDelete(budget.id)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default BudgetList;
