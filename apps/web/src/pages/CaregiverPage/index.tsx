import { useState } from 'react';
import { IconBabyBottle } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import PageHeader from '../../components/ui/PageHeader';
import QueryError from '../../components/ui/QueryError';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import BabyLogForm from '../BabyPage/BabyLogForm';
import BabyTimeline from '../BabyPage/BabyTimeline';
import type { LogFormData } from '../BabyPage/schemas';
import { useCaregiverBabies } from '../../hooks/useCaregiverBabies';
import { useToast } from '../../hooks/useToast';
import { api } from '../../lib/api';
import { formatTime } from '../../lib/format';
import { logTypeLabel } from '../../lib/babyLogTypes';
import type { BabyLog, Page } from '../../lib/types';
import { t } from '../../lib/i18n';

/**
 * The caregiver mode: every baby this user was invited to, from every
 * family, in one list. Picking a baby shows only that baby's routine and
 * the quick log form — nothing else of that family exists on this screen,
 * and the API has no caregiver route to it either.
 */
const CaregiverPage = () => {
  const { babies, isLoading, isError, refetch } = useCaregiverBabies();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const client = useQueryClient();
  const toast = useToast();

  const selected =
    babies.find((entry) => entry.baby.id === selectedId) ?? babies[0] ?? null;

  const logsQuery = useQuery({
    queryKey: ['caregiver', 'logs', selected?.baby.id],
    queryFn: async () =>
      (
        await api.get<Page<BabyLog>>(
          `/api/v1/caregiver/babies/${selected?.baby.id}/logs?limit=50`,
        )
      ).data ?? [],
    enabled: Boolean(selected),
  });

  const createLog = useMutation({
    mutationFn: (values: LogFormData) => {
      const details: Record<string, unknown> = {};
      if (values.type === 'FEEDING' && values.amountMl) {
        details.amountMl = Number(values.amountMl);
      }
      if (values.type === 'SLEEP' && values.durationMinutes) {
        details.durationMinutes = Number(values.durationMinutes);
      }
      if (values.type === 'DIAPER' && values.diaperType) {
        details.diaperType = values.diaperType;
      }
      return api.post(`/api/v1/caregiver/babies/${selected?.baby.id}/logs`, {
        type: values.type,
        occurredAt: new Date(values.occurredAt).toISOString(),
        note: values.note?.trim() || undefined,
        details: Object.keys(details).length ? details : undefined,
      });
    },
    onSuccess: () => {
      setAdding(false);
      void client.invalidateQueries({ queryKey: ['caregiver'] });
      toast.success(t('נרשם. ההורים רואים את זה מיד.'));
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t('התינוקות שלי')}
        subtitle={t('רק שגרת התינוק. קניות, תקציב ויומן של המשפחות לא גלויים כאן.')}
      >
        {selected && (
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => setAdding((value) => !value)}
          >
            {adding ? t('חזרה לציר הזמן') : t('רשום פעילות')}
          </button>
        )}
      </PageHeader>

      {isError ? (
        <div className="card">
          <QueryError
            title={t('שגיאה בטעינת התינוקות')}
            onRetry={() => void refetch()}
            compact
          />
        </div>
      ) : babies.length === 0 ? (
        <EmptyState
          icon={IconBabyBottle}
          title={t('עוד אין תינוקות כאן')}
          description={t('כשמשפחה תזמין אותך כמטפלת, התינוק יופיע כאן.')}
        />
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {babies.map((entry) => (
              <button
                key={entry.accessId}
                type="button"
                onClick={() => {
                  setSelectedId(entry.baby.id);
                  setAdding(false);
                }}
                className={`card text-start transition-colors ${
                  selected?.baby.id === entry.baby.id
                    ? 'border-forest ring-1 ring-forest'
                    : ''
                }`}
                aria-pressed={selected?.baby.id === entry.baby.id}
              >
                <span className="block text-base font-bold text-ink">
                  {entry.baby.displayName}
                </span>
                <span className="block text-sm text-ink-secondary">
                  {entry.familyName}
                </span>
                <span className="mt-1 block text-xs text-ink-secondary">
                  {entry.lastLog
                    ? `${logTypeLabel(entry.lastLog.type)} · ${formatTime(entry.lastLog.occurredAt)}`
                    : t('עוד לא נרשמה פעילות')}
                </span>
              </button>
            ))}
          </div>

          {selected &&
            (adding ? (
              <BabyLogForm
                key={selected.baby.id}
                profiles={[selected.baby]}
                defaultBabyProfileId={selected.baby.id}
                isPending={createLog.isPending}
                error={createLog.error}
                onCancel={() => setAdding(false)}
                onSubmit={(values) => createLog.mutateAsync(values)}
              />
            ) : (
              <BabyTimeline
                logs={logsQuery.data ?? []}
                profiles={[selected.baby]}
                showBaby={false}
                babyName={selected.baby.displayName}
                isLoading={logsQuery.isLoading}
                isDeleting={false}
                onDelete={() => undefined}
                onEdit={() => undefined}
                readOnly
              />
            ))}
        </>
      )}
    </div>
  );
};

export default CaregiverPage;
