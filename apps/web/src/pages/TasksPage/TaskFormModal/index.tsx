import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import CategoryPicker from '../../../components/ui/CategoryPicker';
import Modal from '../../../components/ui/Modal';
import { toDateInputValue } from '../../../lib/format';
import type { FamilyMember, Task, TaskPriority } from '../../../lib/types';
import { taskSchema, type TaskFormData } from '../schemas';
import { t } from '../../../lib/i18n';

interface TaskFormModalProps {
  open: boolean;
  /** The task being edited; omitted when creating a new one. */
  task?: Task;
  /** For the assignee picker. */
  members: FamilyMember[];
  isPending: boolean;
  /** Mutation error, shown inline when it happened. */
  error: unknown;
  onClose: () => void;
  onSubmit: (values: TaskFormData) => void;
}

/** Dialog for adding a task, or editing the given one. */
const TaskFormModal = ({
  open,
  task,
  members,
  isPending,
  error,
  onClose,
  onSubmit,
}: TaskFormModalProps) => {
  const form = useForm<TaskFormData>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      priority: 'MEDIUM',
      title: '',
      description: '',
      category: '',
    },
  });

  // Creating starts blank; editing starts from the task's current values.
  useEffect(() => {
    if (open) {
      form.reset(
        task
          ? {
              priority: task.priority as TaskPriority,
              title: task.title,
              description: task.description ?? '',
              category: task.category ?? '',
              dueAt: task.dueAt ? toDateInputValue(new Date(task.dueAt)) : '',
              assigneeUserId: task.assigneeUserId ?? '',
            }
          : {
              priority: 'MEDIUM',
              title: '',
              description: '',
              category: '',
              dueAt: '',
              assigneeUserId: '',
            },
      );
    }
  }, [open, task, form]);

  const { errors } = form.formState;

  return (
    <Modal
      open={open}
      title={task ? t('עריכת משימה') : t('משימה חדשה')}
      onClose={onClose}
      footer={
        <>
          <button
            type="submit"
            form="task-form"
            className="btn-primary btn-sm"
            disabled={form.formState.isSubmitting || isPending}
          >
            {isPending ? t('שומר…') : task ? t('שמירת שינויים') : t('יצירת משימה')}
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
            {t('ביטול')}
          </button>
        </>
      }
    >
      <form id="task-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="task-title" className="label">
            {t('שם המשימה')}
          </label>
          <input
            id="task-title"
            className={`input ${errors.title ? 'input-error' : ''}`}
            {...form.register('title')}
          />
          {errors.title && <p className="mt-1 text-xs text-error">{errors.title.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="task-priority" className="label">
              {t('עדיפות')}
            </label>
            <select id="task-priority" className="input" {...form.register('priority')}>
              <option value="LOW">{t('נמוכה')}</option>
              <option value="MEDIUM">{t('בינונית')}</option>
              <option value="HIGH">{t('גבוהה')}</option>
              <option value="URGENT">{t('דחופה')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-due" className="label">
              {t('תאריך יעד')}
            </label>
            <input
              id="task-due"
              type="date"
              className="input"
              min={toDateInputValue()}
              {...form.register('dueAt')}
            />
          </div>
        </div>

        <Controller
          control={form.control}
          name="category"
          render={({ field }) => (
            <CategoryPicker
              id="task-category"
              kind="task"
              value={field.value ?? ''}
              onChange={field.onChange}
              error={errors.category?.message}
            />
          )}
        />

        <div className="sm:w-1/2 sm:pe-2">
          <label htmlFor="task-assignee" className="label">
            {t('אחראי/ת')}
          </label>
          <select id="task-assignee" className="input" {...form.register('assigneeUserId')}>
            <option value="">{t('ללא שיוך')}</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.displayName}
                {member.isYou ? t(' (את/ה)') : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="task-description" className="label">
            {t('תיאור')}
          </label>
          <textarea
            id="task-description"
            rows={3}
            className="input"
            {...form.register('description')}
          />
        </div>

        {Boolean(error) && (
          <p className="text-xs text-error" role="alert">
            {error instanceof Error ? error.message : t('שמירת המשימה נכשלה')}
          </p>
        )}
      </form>
    </Modal>
  );
};

export default TaskFormModal;
