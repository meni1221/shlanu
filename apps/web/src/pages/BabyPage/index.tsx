import { useState } from 'react';
import { IconBabyBottle, IconPlus, IconUsers } from '@tabler/icons-react';
import LoadMore from '../../components/ui/LoadMore';
import PageHeader from '../../components/ui/PageHeader';
import QueryError from '../../components/ui/QueryError';
import BabyLogForm from './BabyLogForm';
import BabyManagerModal from '../../components/baby/BabyManagerModal';
import CaregiverModal from '../../components/baby/CaregiverModal';
import BabySwitcher from './BabySwitcher';
import BabyTimeline from './BabyTimeline';
import { useBabyPage } from './useBabyPage';
import { t } from '../../lib/i18n';

/**
 * The baby routine: the babies of the family, the timeline of whichever one is
 * selected, and the form that feeds it. Switching a baby only changes what the
 * timeline asks for, so twins never share a list by accident. Data and
 * mutations live in useBabyPage.
 */
const BabyPage = () => {
  const {
    loadError,
    retryLoad,
    retryingLoad,
    activeTab,
    setActiveTab,
    isManagerOpen,
    setIsManagerOpen,
    setSelected,
    profiles,
    selectedProfile,
    onlyProfile,
    activeId,
    logs,
    logsLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    createLog,
    updateLog,
    editingLog,
    editingValues,
    startEditLog,
    cancelEditLog,
    deleteLog,
    saveProfile,
    deleteProfile,
    heading,
    summary,
  } = useBabyPage();
  const [isCaregiverOpen, setIsCaregiverOpen] = useState(false);

  return (
    <div>
      <PageHeader title={heading} subtitle={summary}>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setIsManagerOpen(true)}
          >
            <IconUsers className="h-4 w-4" />
            {t('תינוקות')}
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setIsCaregiverOpen(true)}
          >
            <IconBabyBottle className="h-4 w-4" />
            {t('מטפלת')}
          </button>
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => (activeTab === 'add' ? cancelEditLog() : setActiveTab('add'))}
          >
            <IconPlus className="h-4 w-4" />
            {activeTab === 'add' ? t('חזרה לציר הזמן') : t('רשום פעילות')}
          </button>
        </div>
      </PageHeader>

      {loadError ? (
        <div className="card">
          <QueryError
            title={t('שגיאה בטעינת שגרת התינוק')}
            onRetry={retryLoad}
            retrying={retryingLoad}
            compact
          />
        </div>
      ) : (
        <>
        {activeTab === 'timeline' && profiles.length > 1 && (
          <BabySwitcher profiles={profiles} selected={activeId ?? 'all'} onSelect={setSelected} />
        )}

        {activeTab === 'add' ? (
          <BabyLogForm
            // A form keyed by the baby it starts on: switching babies gets a
            // fresh one rather than a stale default hiding in the select.
            key={editingLog?.id ?? activeId ?? 'all'}
            profiles={profiles}
            defaultBabyProfileId={activeId ?? profiles[0]?.id ?? ''}
            initialValues={editingValues}
            onCancel={editingLog ? cancelEditLog : undefined}
            isPending={editingLog ? updateLog.isPending : createLog.isPending}
            error={editingLog ? updateLog.error : createLog.error}
            onSubmit={(values) =>
              editingLog
                ? updateLog.mutateAsync({ id: editingLog.id, values })
                : createLog.mutateAsync(values)
            }
          />
        ) : (
          <BabyTimeline
            logs={logs}
            profiles={profiles}
            showBaby={profiles.length > 1 && !selectedProfile}
            babyName={selectedProfile?.displayName ?? onlyProfile?.displayName ?? null}
            isLoading={logsLoading}
            isDeleting={deleteLog.isPending}
            onDelete={(id) => deleteLog.mutate(id)}
            onEdit={startEditLog}
          />
        )}

        {activeTab === 'timeline' && (
          <LoadMore
            hasMore={Boolean(hasNextPage)}
            isLoading={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            label={t('עוד רשומות')}
          />
        )}

        </>
      )}

      <CaregiverModal
        open={isCaregiverOpen}
        profiles={profiles}
        onClose={() => setIsCaregiverOpen(false)}
      />
      <BabyManagerModal
        open={isManagerOpen}
        profiles={profiles}
        isSaving={saveProfile.isPending}
        saveError={saveProfile.error}
        isDeleting={deleteProfile.isPending}
        onClose={() => setIsManagerOpen(false)}
        onSave={(values, id) => saveProfile.mutateAsync({ id, values })}
        onDelete={(profile) => deleteProfile.mutate(profile)}
      />
    </div>
  );
};

export default BabyPage;
