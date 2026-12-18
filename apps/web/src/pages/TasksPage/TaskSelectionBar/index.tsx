import { IconTrash, IconX } from '@tabler/icons-react';
import { t } from '../../../lib/i18n';

interface TaskSelectionBarProps {
  selectedCount: number;
  totalCount: number;
  isDeleting: boolean;
  onSelectAll: () => void;
  onClear: () => void;
  onDelete: () => void;
  onExit: () => void;
}

/** The bar shown while picking tasks for a bulk delete. */
const TaskSelectionBar = ({
  selectedCount,
  totalCount,
  isDeleting,
  onSelectAll,
  onClear,
  onDelete,
  onExit,
}: TaskSelectionBarProps) => (
  <div
    className="card mb-3 flex flex-wrap items-center gap-2 py-2"
    role="toolbar"
    aria-label={t('בחירת משימות')}
  >
    <span className="text-sm font-medium text-ink" aria-live="polite">
      {t('נבחרו {0} מתוך {1}', [selectedCount, totalCount])}
    </span>
    <div className="ms-auto flex flex-wrap items-center gap-2">
      <button type="button" className="btn-secondary btn-sm" onClick={onSelectAll}>
        {t('בחירת הכול')}
      </button>
      <button
        type="button"
        className="btn-secondary btn-sm"
        onClick={onClear}
        disabled={selectedCount === 0}
      >
        {t('ניקוי בחירה')}
      </button>
      <button
        type="button"
        className="btn-danger btn-sm"
        onClick={onDelete}
        disabled={selectedCount === 0 || isDeleting}
      >
        <IconTrash className="h-4 w-4" />
        {isDeleting ? t('מוחק…') : t('מחיקת הנבחרות')}
      </button>
      <button
        type="button"
        className="btn-secondary btn-sm"
        onClick={onExit}
        aria-label={t('יציאה ממצב בחירה')}
      >
        <IconX className="h-4 w-4" />
        {t('סיום')}
      </button>
    </div>
  </div>
);

export default TaskSelectionBar;
