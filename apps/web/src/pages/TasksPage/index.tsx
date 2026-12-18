import { useCallback, useEffect, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconCheckbox, IconPlus } from '@tabler/icons-react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import { useFamilyMembers } from '../../hooks/useFamily';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import QueryError from '../../components/ui/QueryError';
import LoadMore from '../../components/ui/LoadMore';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import type { Page, Task } from '../../lib/types';
import TaskFilterBar from './TaskFilterBar';
import TaskList from './TaskList';
import TaskFormModal from './TaskFormModal';
import TaskSelectionBar from './TaskSelectionBar';
import type { TaskFilter } from './types';
import type { TaskFormData } from './schemas';
import PageHeader from '../../components/ui/PageHeader';
import { useConsumeNewParam } from '../../hooks/useConsumeNewParam';
import { t } from '../../lib/i18n';

const TASKS_PAGE_SIZE = 50;

const fetchTaskPage = async (filter: TaskFilter, offset: number): Promise<Page<Task>> => {
  const params = new URLSearchParams({
    limit: String(TASKS_PAGE_SIZE),
    offset: String(offset),
  });
  if (filter !== 'all') params.set('status', filter);

  return api.get<Page<Task>>(`/api/v1/tasks?${params.toString()}`);
};

const fetchTask = async (id: string): Promise<Task> =>
  (await api.get<{ data: Task }>(`/api/v1/tasks/${id}`)).data;

/**
 * The family task board: the filter row, the list and the dialog that adds a
 * task. The filter is the server's, so the list is never a filtered view of
 * whatever page happens to be loaded.
 */
const TasksPage = () => {
  const client = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | undefined>(undefined);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());

  // A notification link arrives as `/app/tasks?focus=<id>`: the task is then
  // brought into view, which also means showing the whole list rather than
  // whatever filter was left behind.
  const [searchParams] = useSearchParams();
  const focusId = searchParams.get('focus') ?? undefined;

  useEffect(() => {
    if (focusId) setFilter('all');
  }, [focusId]);

  // A quick action arrives as `/app/tasks?new=1`: open the create form at once.
  const openCreateFromLink = useCallback(() => {
    setEditingTask(undefined);
    setIsFormOpen(true);
  }, []);
  useConsumeNewParam('1', openCreateFromLink);

  const {
    data: pages,
    isLoading,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['tasks', filter],
    queryFn: ({ pageParam }) => fetchTaskPage(filter, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.length * TASKS_PAGE_SIZE : undefined,
  });

  const loadedTasks = pages?.pages.flatMap((page) => page.data) ?? [];

  // The focused task may be older than the first page, so it is fetched on its
  // own and put on top rather than searched for among the loaded rows.
  const { data: focusedTask } = useQuery({
    queryKey: ['tasks', 'one', focusId],
    queryFn: () => fetchTask(focusId as string),
    enabled: Boolean(focusId),
    retry: false,
  });

  const tasks =
    focusedTask && !loadedTasks.some((task) => task.id === focusedTask.id)
      ? [focusedTask, ...loadedTasks]
      : loadedTasks;

  const { data: members } = useFamilyMembers();

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ['tasks'] });
    void client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createTask = useMutation({
    mutationFn: (values: TaskFormData) =>
      api.post('/api/v1/tasks', {
        ...values,
        description: values.description?.trim() || undefined,
        category: values.category?.trim() || undefined,
        dueAt: values.dueAt ? new Date(values.dueAt).toISOString() : undefined,
        assigneeUserId: values.assigneeUserId || undefined,
      }),
    onSuccess: () => {
      invalidate();
      toast.success(t('המשימה נוצרה'));
    },
    onError: (error) => toast.error(t('המשימה לא נוצרה'), errorMessage(error)),
  });

  const updateTask = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/api/v1/tasks/${id}`, { status }),
    onSuccess: invalidate,
    onError: (error) => toast.error(t('עדכון המשימה נכשל'), errorMessage(error)),
  });

  const deleteTask = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/tasks/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(t('המשימה נמחקה'));
    },
    onError: (error) => toast.error(t('מחיקת המשימה נכשלה'), errorMessage(error)),
  });

  const editTask = useMutation({
    mutationFn: ({ id, values }: { id: string; values: TaskFormData }) =>
      api.patch(`/api/v1/tasks/${id}`, {
        title: values.title.trim(),
        description: values.description?.trim() || null,
        priority: values.priority,
        category: values.category?.trim() || null,
        dueAt: values.dueAt ? new Date(values.dueAt).toISOString() : null,
        assigneeUserId: values.assigneeUserId || null,
      }),
    onSuccess: () => {
      invalidate();
      toast.success(t('המשימה עודכנה'));
    },
    onError: (error) => toast.error(t('עדכון המשימה נכשל'), errorMessage(error)),
  });

  const bulkDelete = useMutation({
    mutationFn: (ids: string[]) =>
      api.post<{ success: boolean; deleted: number }>('/api/v1/tasks/bulk-delete', { ids }),
    onSuccess: (result) => {
      invalidate();
      setSelectedIds(new Set());
      setSelectionMode(false);
      toast.success(
        result.deleted === 1 ? t('משימה אחת נמחקה') : t('{0} משימות נמחקו', [result.deleted]),
      );
    },
    onError: (error) => toast.error(t('מחיקת המשימות נכשלה'), errorMessage(error)),
  });

  const onSubmit = async (values: TaskFormData) => {
    if (editingTask) {
      await editTask.mutateAsync({ id: editingTask.id, values });
    } else {
      await createTask.mutateAsync(values);
    }
    setIsFormOpen(false);
    setEditingTask(undefined);
  };

  const openCreate = () => {
    setEditingTask(undefined);
    setIsFormOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditingTask(task);
    setIsFormOpen(true);
  };

  const toggleSelect = (id: string) =>
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const confirmBulkDelete = async () => {
    const count = selectedIds.size;
    const ok = await confirm({
      title: count === 1 ? t('למחוק משימה אחת?') : t('למחוק {0} משימות?', [count]),
      description: t('המשימות שנבחרו יימחקו לצמיתות.'),
      confirmLabel: t('מחיקה'),
      tone: 'danger',
    });
    if (ok) bulkDelete.mutate([...selectedIds]);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error && !pages) {
    return (
      <QueryError
        title={t('שגיאה בטעינת משימות')}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  return (
    <div>
      <PageHeader title={t('משימות')}>
        {!selectionMode && tasks.length > 0 && (
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setSelectionMode(true)}
          >
            <IconCheckbox className="h-4 w-4" />
            {t('בחירה')}
          </button>
        )}
        <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
          <IconPlus className="h-4 w-4" />
          {t('משימה חדשה')}
        </button>
      </PageHeader>

      <TaskFilterBar filter={filter} onChange={setFilter} />

      {selectionMode && (
        <TaskSelectionBar
          selectedCount={selectedIds.size}
          totalCount={tasks.length}
          isDeleting={bulkDelete.isPending}
          onSelectAll={() => setSelectedIds(new Set(tasks.map((task) => task.id)))}
          onClear={() => setSelectedIds(new Set())}
          onDelete={() => void confirmBulkDelete()}
          onExit={() => {
            setSelectionMode(false);
            setSelectedIds(new Set());
          }}
        />
      )}

      <TaskList
        tasks={tasks}
        members={members ?? []}
        focusId={focusId}
        isUpdating={updateTask.isPending}
        isDeleting={deleteTask.isPending}
        deleteError={deleteTask.error}
        onCreate={openCreate}
        onEdit={openEdit}
        selectionMode={selectionMode}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onToggle={(task) =>
          updateTask.mutate({
            id: task.id,
            status: task.status === 'COMPLETED' ? 'OPEN' : 'COMPLETED',
          })
        }
        onDelete={(id) => deleteTask.mutate(id)}
      />

      <LoadMore
        hasMore={Boolean(hasNextPage)}
        isLoading={isFetchingNextPage}
        onClick={() => void fetchNextPage()}
        label={t('עוד משימות')}
      />

      <TaskFormModal
        open={isFormOpen}
        task={editingTask}
        members={members ?? []}
        isPending={createTask.isPending || editTask.isPending}
        error={editingTask ? editTask.error : createTask.error}
        onClose={() => {
          setIsFormOpen(false);
          setEditingTask(undefined);
        }}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default TasksPage;
