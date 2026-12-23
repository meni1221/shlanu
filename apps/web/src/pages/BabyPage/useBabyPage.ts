import { useCallback, useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import { useToast } from '../../hooks/useToast';
import type { BabyLog, Page } from '../../lib/types';
import { profileAge } from '../../components/baby/profileAge';
import { toDateTimeInputValue } from '../../lib/format';
import type { LogFormData } from './schemas';
import { useBabyProfiles } from '../../hooks/useBabyProfiles';
import { t } from '../../lib/i18n';
import { useConsumeNewParam } from '../../hooks/useConsumeNewParam';

const BABY_LOGS_PAGE_SIZE = 50;

const fetchLogPage = async (
  babyProfileId: string | null,
  offset: number,
): Promise<Page<BabyLog>> => {
  const params = new URLSearchParams({
    limit: String(BABY_LOGS_PAGE_SIZE),
    offset: String(offset),
  });
  if (babyProfileId) params.set('babyProfileId', babyProfileId);

  return api.get<Page<BabyLog>>(`/api/v1/baby/logs?${params.toString()}`);
};

/**
 * Everything the baby screen needs from the server: the profiles, the
 * selected baby's timeline (paged) and every mutation, with its toast.
 * The page component only lays the pieces out.
 */
export const useBabyPage = () => {
  const client = useQueryClient();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'timeline' | 'add'>('timeline');

  // A quick action arrives as `/app/baby?new=1`: start on the log form.
  const openAddFromLink = useCallback(() => setActiveTab('add'), []);
  useConsumeNewParam('1', openAddFromLink);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<BabyLog | null>(null);
  const [selected, setSelected] = useState('all');

  const {
    profiles,
    profilesKnown,
    profilesLoading,
    profilesError,
    refetchProfiles,
    profilesFetching,
    saveProfile,
    deleteProfile,
  } = useBabyProfiles({ onProfileAdded: (id) => setSelected(id) });

  // Derived rather than stored: a baby deleted here (or on another device)
  // stops being the selection by itself, and the timeline falls back to "all".
  const selectedProfile = profiles.find((profile) => profile.id === selected) ?? null;
  const activeId = selectedProfile?.id ?? null;

  const {
    data: logPages,
    isLoading: logsLoading,
    error: logsError,
    refetch: refetchLogs,
    isFetching: logsFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['baby', 'logs', activeId ?? 'all'],
    queryFn: ({ pageParam }) => fetchLogPage(activeId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.length * BABY_LOGS_PAGE_SIZE : undefined,
  });

  const logs = logPages?.pages.flatMap((page) => page.data) ?? [];

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ['baby'] });
    void client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const logDetails = (values: LogFormData): Record<string, unknown> => {
    const details: Record<string, unknown> = {};
    if (values.type === 'FEEDING' && values.amountMl) details.amountMl = Number(values.amountMl);
    if (values.type === 'SLEEP' && values.durationMinutes) {
      details.durationMinutes = Number(values.durationMinutes);
    }
    if (values.type === 'DIAPER' && values.diaperType) details.diaperType = values.diaperType;
    return details;
  };

  const createLog = useMutation({
    mutationFn: (values: LogFormData) => {
      const details = logDetails(values);

      return api.post('/api/v1/baby/logs', {
        type: values.type,
        // Left out only while the family has no baby yet: the API creates one.
        babyProfileId: values.babyProfileId || undefined,
        occurredAt: new Date(values.occurredAt).toISOString(),
        note: values.note?.trim() || undefined,
        details: Object.keys(details).length > 0 ? details : undefined,
      });
    },
    onSuccess: () => {
      invalidate();
      setActiveTab('timeline');
      toast.success(t('הרשומה נוספה ליומן'));
    },
    onError: (error) => toast.error(t('הוספת הרשומה נכשלה'), errorMessage(error)),
  });

  const updateLog = useMutation({
    mutationFn: ({ id, values }: { id: string; values: LogFormData }) =>
      api.patch(`/api/v1/baby/logs/${id}`, {
        type: values.type,
        occurredAt: new Date(values.occurredAt).toISOString(),
        note: values.note?.trim() ?? '',
        details: logDetails(values),
      }),
    onSuccess: () => {
      invalidate();
      setEditingLog(null);
      setActiveTab('timeline');
      toast.success(t('הרשומה עודכנה'));
    },
    onError: (error) => toast.error(t('עדכון הרשומה נכשל'), errorMessage(error)),
  });

  const startEditLog = (log: BabyLog) => {
    setEditingLog(log);
    setActiveTab('add');
  };

  const cancelEditLog = () => {
    setEditingLog(null);
    setActiveTab('timeline');
  };

  const editingValues: LogFormData | undefined = editingLog
    ? {
        type: editingLog.type,
        babyProfileId: editingLog.babyProfileId,
        occurredAt: toDateTimeInputValue(new Date(editingLog.occurredAt)),
        amountMl:
          typeof editingLog.details?.amountMl === 'number'
            ? String(editingLog.details.amountMl)
            : undefined,
        durationMinutes:
          typeof editingLog.details?.durationMinutes === 'number'
            ? String(editingLog.details.durationMinutes)
            : undefined,
        diaperType:
          editingLog.details?.diaperType === 'WET' ||
          editingLog.details?.diaperType === 'DIRTY' ||
          editingLog.details?.diaperType === 'BOTH'
            ? editingLog.details.diaperType
            : '',
        note: editingLog.note ?? '',
      }
    : undefined;

  const deleteLog = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/baby/logs/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(t('הרשומה נמחקה'));
    },
    onError: (error) => toast.error(t('מחיקת הרשומה נכשלה'), errorMessage(error)),
  });


  const heading = profiles.length > 1 ? t('שגרת התינוקות') : t('שגרת התינוק');
  const onlyProfile = profiles.length === 1 ? profiles[0] : null;
  const headerProfile = selectedProfile ?? onlyProfile;
  const headerAge = profileAge(headerProfile);

  const summary = profilesLoading
    ? t('טוען…')
    : headerProfile
      ? `${headerProfile.displayName}${headerAge ? ` · ${headerAge}` : ''}`
      : profiles.length > 1
        ? t('{0} תינוקות', [profiles.length])
        : t('הגדירו פרופיל תינוק כדי להתחיל');

  // A failed first load must not look like an empty routine: the page
  // shows a retry state instead of "no entries yet".
  const loadError = (profilesError && !profilesKnown) || (logsError && !logPages);
  const retryLoad = () => {
    if (profilesError) void refetchProfiles();
    if (logsError) void refetchLogs();
  };

  return {
    loadError: Boolean(loadError),
    retryLoad,
    retryingLoad: profilesFetching || logsFetching,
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
  };
};
