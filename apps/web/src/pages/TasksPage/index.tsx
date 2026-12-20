import { IconCheckbox, IconPlus } from '@tabler/icons-react';
import QueryError from '../../components/ui/QueryError';
import LoadMore from '../../components/ui/LoadMore';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import PageHeader from '../../components/ui/PageHeader';
import TaskFilterBar from './TaskFilterBar';
import TaskList from './TaskList';
import TaskFormModal from './TaskFormModal';
import TaskSelectionBar from './TaskSelectionBar';
import { useTasksPage } from './useTasksPage';
import { TASKS_PAGE_TEXT } from './constants';
import './style.scss';

/**
 * The family task board: the filter row, the list and the dialog that adds a
 * task. The filter is the server's, so the list is never a filtered view of
 * whatever page happens to be loaded. Data and mutations live in
 * useTasksPage; strings live in constants.ts and styling in style.scss,
 * next to this file.
 */
const TasksPage = () => {
  const {
    filter,
    setFilter,
    tasks,
    members,
    focusId,
    isLoading,
    error,
    hasPages,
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
    isFormPending,
    formError,
    selectionMode,
    setSelectionMode,
    selectedIds,
    setSelectedIds,
    toggleSelect,
    exitSelection,
    confirmBulkDelete,
    isBulkDeleting,
    updateTask,
    deleteTask,
  } = useTasksPage();

  if (isLoading) {
    return (
      <div className="tasks-page__loading">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error && !hasPages) {
    return (
      <QueryError
        title={TASKS_PAGE_TEXT.loadError}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  return (
    <div>
      <PageHeader title={TASKS_PAGE_TEXT.title}>
        {!selectionMode && tasks.length > 0 && (
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setSelectionMode(true)}
          >
            <IconCheckbox className="tasks-page__icon" />
            {TASKS_PAGE_TEXT.select}
          </button>
        )}
        <button type="button" className="btn-primary btn-sm" onClick={openCreate}>
          <IconPlus className="tasks-page__icon" />
          {TASKS_PAGE_TEXT.newTask}
        </button>
      </PageHeader>

      <TaskFilterBar filter={filter} onChange={setFilter} />

      {selectionMode && (
        <TaskSelectionBar
          selectedCount={selectedIds.size}
          totalCount={tasks.length}
          isDeleting={isBulkDeleting}
          onSelectAll={() => setSelectedIds(new Set(tasks.map((task) => task.id)))}
          onClear={() => setSelectedIds(new Set())}
          onDelete={() => void confirmBulkDelete()}
          onExit={exitSelection}
        />
      )}

      <TaskList
        tasks={tasks}
        members={members}
        focusId={focusId}
        isUpdating={updateTask.isPending}
        isDeleting={deleteTask.isPending}
        deleteError={deleteTask.error}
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
        label={TASKS_PAGE_TEXT.loadMore}
      />

      <TaskFormModal
        open={isFormOpen}
        task={editingTask}
        members={members}
        isPending={isFormPending}
        error={formError}
        onClose={closeForm}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default TasksPage;
