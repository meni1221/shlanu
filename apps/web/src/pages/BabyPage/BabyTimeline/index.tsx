import { useMemo } from 'react';
import { IconBabyBottle, IconFile, IconPencil } from '@tabler/icons-react';
import DeleteButton from '../../../components/ui/DeleteButton';
import EmptyState from '../../../components/ui/EmptyState';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';
import { LOG_TYPES } from '../../../lib/babyLogTypes';
import { formatDate, formatTime, toDateInputValue } from '../../../lib/format';
import type { BabyLog, BabyProfile } from '../../../lib/types';
import { babyColorTokens } from '../../../lib/babyColors';
import { detailSummary } from '../detailSummary';
import { t } from '../../../lib/i18n';

interface BabyTimelineProps {
  logs: BabyLog[];
  /** Used to name and colour each entry while the whole family is on screen. */
  profiles: BabyProfile[];
  /** True while "all" is selected: every row then says whose entry it is. */
  showBaby: boolean;
  /** The baby whose timeline this is, when one is selected. */
  babyName?: string | null;
  isLoading: boolean;
  /** A deletion is in flight, so every delete button waits. */
  isDeleting: boolean;
  onDelete: (id: string) => void;
  onEdit: (log: BabyLog) => void;
  /** Caregiver view: the routine is visible, editing stays with the parents. */
  readOnly?: boolean;
}

/** The recorded activity, grouped by day, newest first. */
const BabyTimeline = ({
  logs,
  profiles,
  showBaby,
  babyName,
  isLoading,
  isDeleting,
  onDelete,
  onEdit,
  readOnly = false,
}: BabyTimelineProps) => {
  const groupedLogs = useMemo(() => {
    const groups = new Map<string, BabyLog[]>();
    for (const log of logs) {
      const key = toDateInputValue(new Date(log.occurredAt));
      const list = groups.get(key) ?? [];
      list.push(log);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [logs]);

  const profilesById = useMemo(() => {
    return new Map(profiles.map((profile) => [profile.id, profile]));
  }, [profiles]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={IconBabyBottle}
          title={t(t('אין רשומות עדיין'))}
          description={
            babyName
              ? t(t('עדיין לא נרשמה פעילות של {0}'), [babyName])
              : t(t('התחילו לרשום את הפעילות הראשונה של התינוק'))
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {groupedLogs.map(([day, dayLogs]) => (
        <section key={day}>
          <h2 className="mb-2 text-sm font-semibold text-ink">{formatDate(day)}</h2>
          <ul className="space-y-2">
            {dayLogs.map((log) => {
              const meta = LOG_TYPES.find((item) => item.type === log.type);
              const Icon = meta?.icon ?? IconFile;
              const details = detailSummary(log);
              const profile = profilesById.get(log.babyProfileId);

              return (
                <li key={log.id} className="card flex flex-wrap items-center gap-3 py-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sage-light text-forest-text"
                    aria-hidden="true"
                  >
                    <Icon className="h-5 w-5" />
                  </span>

                  <div className="min-w-0 flex-1 basis-48">
                    <p className="text-sm font-medium text-ink">
                      {showBaby && profile && (
                        <>
                          <span
                            className={`me-1 inline-block h-2 w-2 rounded-full align-middle ${babyColorTokens(profile.color).dot}`}
                            aria-hidden="true"
                          />
                          {profile.displayName} ·{' '}
                        </>
                      )}
                      {meta?.label ?? log.type} · {formatTime(log.occurredAt)}
                    </p>
                    {(details.length > 0 || log.note || log.createdByName) && (
                      <p className="break-words text-xs text-ink-secondary">
                        {[
                          ...details,
                          log.note,
                          log.createdByName
                            ? t(t('דיווח/ה {0}'), [log.createdByName])
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>

                  {!readOnly && (
                  <button
                    type="button"
                    className="btn-ghost btn-sm shrink-0"
                    onClick={() => onEdit(log)}
                    aria-label={t(t('עריכת הרשומה מ-{0}'), [formatTime(log.occurredAt)])}
                  >
                    <IconPencil className="h-4 w-4" />
                    {t('עריכה')}
                  </button>
                  )}
                  {!readOnly && (
                  <DeleteButton
                    itemLabel={t(t('הרשומה מ-{0}'), [formatTime(log.occurredAt)])}
                    disabled={isDeleting}
                    onConfirm={() => onDelete(log.id)}
                  />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default BabyTimeline;
