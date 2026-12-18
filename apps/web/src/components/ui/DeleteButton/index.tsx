import { IconTrash } from '@tabler/icons-react';
import { useConfirm } from '../../../hooks/useConfirm';
import { t } from '../../../lib/i18n';

interface DeleteButtonProps {
  onConfirm: () => void;
  /** Describes what is being deleted, e.g. "את המשימה קניות". */
  itemLabel: string;
  /**
   * Replaces the default confirmation text when the deletion has a
   * consequence the user must see first, e.g. it also deletes elsewhere.
   */
  confirmDescription?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * The delete action of a list row: one click, then the app's own confirm
 * dialog. Nothing is removed until the dialog is answered, and the button
 * itself carries no hidden second state to disarm.
 */
const DeleteButton = ({
  onConfirm,
  itemLabel,
  confirmDescription,
  disabled = false,
  className = '',
}: DeleteButtonProps) => {
  const confirm = useConfirm();

  const handleClick = async () => {
    const confirmed = await confirm({
      title: t('אישור מחיקה'),
      description:
        confirmDescription ?? t('למחוק {0}? אי אפשר לבטל את הפעולה.', [itemLabel]),
      confirmLabel: t('מחיקה'),
      tone: 'danger',
    });

    if (confirmed) onConfirm();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={`btn-ghost btn-sm shrink-0 text-error ${className}`}
      aria-label={t('מחיקת {0}', [itemLabel])}
    >
      <IconTrash className="h-4 w-4" />
      {t('מחיקה')}
    </button>
  );
};

export default DeleteButton;
