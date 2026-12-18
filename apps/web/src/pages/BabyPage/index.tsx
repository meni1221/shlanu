import { IconPlus, IconUsers } from '@tabler/icons-react';
import LoadMore from '../../components/ui/LoadMore';
import PageHeader from '../../components/ui/PageHeader';
import QueryError from '../../components/ui/QueryError';
import BabyLogForm from './BabyLogForm';
import BabyManagerModal from './BabyManagerModal';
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
    deleteLog,
    saveProfile,
    deleteProfile,
    heading,
    summary,
  } = useBabyPage();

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
            className="btn-primary btn-sm"
            onClick={() => setActiveTab(activeTab === 'add' ? 'timeline' : 'add')}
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
            key={activeId ?? 'all'}
            profiles={profiles}
            defaultBabyProfileId={activeId ?? profiles[0]?.id ?? ''}
            isPending={createLog.isPending}
            error={createLog.error}
            onSubmit={(values) => createLog.mutateAsync(values)}
          />
        ) : (
          <BabyTimeline
            logs={logs}
            profiles={profiles}
            showBaby={profiles.length > 1 && !selectedProfile}
            babyName={selectedProfile?.displayName ?? onlyProfile?.displayName ?? null}
            isLoading={logsLoading}
            isDeleting={deleteLog.isPending}
            onAdd={() => setActiveTab('add')}
            onDelete={(id) => deleteLog.mutate(id)}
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
