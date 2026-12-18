import { useEffect, useRef } from 'react';
import { IconCheck, IconPencil, IconPlus } from '@tabler/icons-react';
import Badge from '../../../components/ui/Badge';
import DeleteButton from '../../../components/ui/DeleteButton';
import EmptyState from '../../../components/ui/EmptyState';
import { formatDate } from '../../../lib/format';
import type { FamilyMember, Task, TaskPriority } from '../../../lib/types';
import { priorityLabels, priorityVariants, statusLabels } from '../taskLabels';
import { t } from '../../../lib/i18n';

interface TaskListProps {
  tasks: Task[];
  members: FamilyMember[];
  /** Task to bring into view, set when arriving from a notification. */
  focusId?: string;
  /** A status flip is in flight. */
  isUpdating: boolean;
  /** A deletion is in flight, so every delete button waits. */
  isDeleting: boolean;
  /** Mutation error of the deletion, shown when it happened. */
  deleteError: unknown;
  onCreate: () => void;
  onToggle: (task: Task) => void;
  onDelete: (id: string) => void;
  onEdit: (task: Task) => void;
  /** Picking tasks for a bulk delete: rows get a selection checkbox. */
  selectionMode: boolean;
  selectedIds: ReadonlySet<string>;
  onToggleSelect: (id: string) => void;
}

/** The filtered task list, each row with its checkbox, badges and delete. */
const TaskList = ({
  tasks,
  members,
  focusId,
  isUpdating,
  isDeleting,
  deleteError,
  onCreate,
  onToggle,
  onDelete,
  onEdit,
  selectionMode,
  selectedIds,
  onToggleSelect,
}: TaskListProps) => {
  const memberName = (userId?: string) =>
    members.find((member) => member.id === userId)?.displayName;

  const focusedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusId) focusedRef.current?.scrollIntoView({ block: 'center' });
  }, [focusId]);

  return (
    <>
      {Boolean(deleteError) && (
        <p className="mb-3 text-sm text-error" role="alert">
          {deleteError instanceof Error ? deleteError.message : t('המחיקה נכשלה')}
        </p>
      )}

      {tasks.length === 0 ? (
        <EmptyState
          icon={IconCheck}
          title={t('אין משימות')}
          description={t('צרו את המשימה הראשונה שלכם')}
          action={
            <button type="button" className="btn-primary btn-sm" onClick={onCreate}>
              <IconPlus className="h-4 w-4" />
              {t('משימה חדשה')}
            </button>
          }
        />
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => {
            const isCompleted = task.status === 'COMPLETED';
            const isFocused = task.id === focusId;

            return (
              <div
                key={task.id}
                ref={isFocused ? focusedRef : undefined}
                className={`card flex flex-wrap items-center gap-3 py-3 ${
                  isFocused ? 'border-forest ring-2 ring-forest/30' : ''
                }`}
              >
                {selectionMode && (
                  <input
                    type="checkbox"
                    checked={selectedIds.has(task.id)}
                    onChange={() => onToggleSelect(task.id)}
                    aria-label={t('בחירת המשימה "{0}"', [task.title])}
                    className="h-5 w-5 shrink-0 accent-forest"
                  />
                )}

                <button
                  type="button"
                  onClick={() => onToggle(task)}
                  disabled={isUpdating}
                  aria-label={
                    isCompleted
                      ? t('סימון "{0}" כפתוחה', [task.title])
                      : t('סימון "{0}" כהושלמה', [task.title])
                  }
                  aria-pressed={isCompleted}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                    isCompleted
                      ? 'border-forest bg-forest text-white'
                      : 'border-border hover:border-forest'
                  }`}
                >
                  {isCompleted && <IconCheck className="h-3 w-3" />}
                </button>

                {/* basis-48 keeps the text readable: badges and actions wrap below
                    on narrow screens instead of squeezing the title word by word. */}
                <div className="min-w-0 flex-1 basis-48">
                  <p
                    className={`text-sm font-medium ${
                      isCompleted ? 'text-ink-secondary line-through' : 'text-ink'
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {task.dueAt && (
                      <>
                        {t('יעד:')} {formatDate(task.dueAt)} ·{' '}
                      </>
                    )}
                    {task.category && <>{task.category} · </>}
                    {task.assigneeUserId && (
                      <>
                        {t('אחראי/ת:')} {memberName(task.assigneeUserId) ?? t('חבר/ת משפחה')}
                      </>
                    )}
                  </p>
                </div>

                <div className="ms-auto flex items-center gap-2">
                  <Badge variant={priorityVariants[task.priority as TaskPriority]}>
                    {priorityLabels[task.priority]}
                  </Badge>
                  <Badge variant={isCompleted ? 'success' : 'neutral'}>
                    {statusLabels[task.status]}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => onEdit(task)}
                    aria-label={t('עריכת המשימה "{0}"', [task.title])}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-cream hover:text-ink"
                  >
                    <IconPencil className="h-4 w-4" />
                  </button>
                  <DeleteButton
                    itemLabel={t('המשימה "{0}"', [task.title])}
                    disabled={isDeleting}
                    onConfirm={() => onDelete(task.id)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};

export default TaskList;
