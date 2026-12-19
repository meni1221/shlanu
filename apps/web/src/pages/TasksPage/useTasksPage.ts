import { useCallback, useEffect, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import { useFamilyMembers } from '../../hooks/useFamily';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import { useConsumeNewParam } from '../../hooks/useConsumeNewParam';
import type { Page, Task } from '../../lib/types';
import type { TaskFilter } from './types';
import type { TaskFormData } from './schemas';
import { TASKS_PAGE_SIZE, TASKS_PAGE_TEXT } from './constants';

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
 * Everything the tasks screen needs from the server: the paged list, the
 * focused task from a notification link, every mutation with its toast, and
 * the form/selection state. The page component only lays the pieces out.
 */
export const useTasksPage = () => {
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

  const openCreate = useCallback(() => {
    setEditingTask(undefined);
    setIsFormOpen(true);
  }, []);

  // A quick action arrives as `/app/tasks?new=1`: open the create form at once.
  useConsumeNewParam('1', openCreate);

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
      toast.success(TASKS_PAGE_TEXT.created);
    },
    onError: (error) => toast.error(TASKS_PAGE_TEXT.createFailed, errorMessage(error)),
  });

  const updateTask = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/api/v1/tasks/${id}`, { status }),
    onSuccess: invalidate,
    onError: (error) => toast.error(TASKS_PAGE_TEXT.updateFailed, errorMessage(error)),
  });

  const deleteTask = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/tasks/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(TASKS_PAGE_TEXT.deleted);
    },
    onError: (error) => toast.error(TASKS_PAGE_TEXT.deleteFailed, errorMessage(error)),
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
      toast.success(TASKS_PAGE_TEXT.updated);
    },
    onError: (error) => toast.error(TASKS_PAGE_TEXT.updateFailed, errorMessage(error)),
  });

  const bulkDelete = useMutation({
    mutationFn: (ids: string[]) =>
      api.post<{ success: boolean; deleted: number }>('/api/v1/tasks/bulk-delete', { ids }),
    onSuccess: (result) => {
      invalidate();
      setSelectedIds(new Set());
      setSelectionMode(false);
      toast.success(TASKS_PAGE_TEXT.bulkDeleted(result.deleted));
    },
    onError: (error) => toast.error(TASKS_PAGE_TEXT.bulkDeleteFailed, errorMessage(error)),
  });

  const closeForm = useCallback(() => {
    setIsFormOpen(false);
    setEditingTask(undefined);
  }, []);

  const onSubmit = async (values: TaskFormData) => {
    if (editingTask) {
      await editTask.mutateAsync({ id: editingTask.id, values });
    } else {
      await createTask.mutateAsync(values);
    }
    closeForm();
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

  const exitSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  const confirmBulkDelete = async () => {
    const ok = await confirm({
      title: TASKS_PAGE_TEXT.bulkDeleteTitle(selectedIds.size),
      description: TASKS_PAGE_TEXT.bulkDeleteDescription,
      confirmLabel: TASKS_PAGE_TEXT.deleteLabel,
      tone: 'danger',
    });
    if (ok) bulkDelete.mutate([...selectedIds]);
  };

  return {
    filter,
    setFilter,
    tasks,
    members: members ?? [],
    focusId,
    isLoading,
    error,
    hasPages: Boolean(pages),
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFormOpen,
    editingTask,
    openCreate,
    openEdit,
    closeForm,
    onSubmit,
    isFormPending: createTask.isPending || editTask.isPending,
    formError: editingTask ? editTask.error : createTask.error,
    selectionMode,
    setSelectionMode,
    selectedIds,
    setSelectedIds,
    toggleSelect,
    exitSelection,
    confirmBulkDelete,
    isBulkDeleting: bulkDelete.isPending,
    updateTask,
    deleteTask,
  };
};
