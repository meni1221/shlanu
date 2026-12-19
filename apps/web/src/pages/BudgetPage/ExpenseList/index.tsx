import { IconCoin, IconFileSpreadsheet, IconPencil } from '@tabler/icons-react';
import Badge from '../../../components/ui/Badge';
import DeleteButton from '../../../components/ui/DeleteButton';
import EmptyState from '../../../components/ui/EmptyState';
import { formatCurrency, formatDate } from '../../../lib/format';
import type { Expense, FamilyMember } from '../../../lib/types';
import { t } from '../../../lib/i18n';

interface ExpenseListProps {
  expenses: Expense[];
  /** Family members, to show who an expense is attributed to. */
  members: FamilyMember[];
  /** A deletion is in flight, so every delete button waits. */
  isDeleting: boolean;
  /** The Excel export is being prepared. */
  isExporting: boolean;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onExport: () => void;
}

/** Every expense recorded, newest first as the API returns them. The export
 * next to the heading is the running cycle only — its label says so. */
const ExpenseList = ({
  expenses,
  members,
  isDeleting,
  isExporting,
  onEdit,
  onDelete,
  onExport,
}: ExpenseListProps) => {
  const memberName = (id: string | null | undefined) =>
    members.find((member) => member.id === id)?.displayName;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title">{t(t('הוצאות'))}</h2>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={onExport}
          disabled={isExporting}
        >
          <IconFileSpreadsheet className="h-4 w-4" />
          {isExporting ? t(t('מכין קובץ…')) : t(t('ייצוא המחזור לאקסל'))}
        </button>
      </div>

      {expenses.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={IconCoin}
            title={t(t('אין הוצאות'))}
            description={t(t('התחילו להזין הוצאות כדי לראות את התמונה הכוללת'))}
          />
        </div>
      ) : (
        <ul className="space-y-2">
          {expenses.map((expense) => {
            const spender = expense.spentByUserId ? memberName(expense.spentByUserId) : null;
            return (
              <li key={expense.id} className="card flex flex-wrap items-center gap-3 py-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream text-ink-secondary"
                  aria-hidden="true"
                >
                  <IconCoin className="h-5 w-5" />
                </span>

                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-sm font-medium text-ink">{expense.category}</p>
                  <p className="break-words text-xs text-ink-secondary">
                    {formatDate(expense.occurredAt)}
                    {expense.spentByUserId && <> · {spender ?? t(t('בן/בת משפחה'))}</>}
                    {expense.description && <> · {expense.description}</>}
                  </p>
                </div>

                <Badge variant="neutral">
                  <span className="text-numeric">
                    {formatCurrency(expense.amount, expense.currency)}
                  </span>
                </Badge>

                <button
                  type="button"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-cream hover:text-ink"
                  aria-label={t('עריכת ההוצאה על {0}', [expense.category])}
                  onClick={() => onEdit(expense)}
                >
                  <IconPencil className="h-4 w-4" aria-hidden="true" />
                </button>

                <DeleteButton
                  itemLabel={t(t('ההוצאה על {0}'), [expense.category])}
                  disabled={isDeleting}
                  onConfirm={() => onDelete(expense.id)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default ExpenseList;
