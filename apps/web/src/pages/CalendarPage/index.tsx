import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconPlus } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import { toDateInputValue } from '../../lib/format';
import { useToast } from '../../hooks/useToast';
import type { CalendarEvent } from '../../lib/types';
import CalendarGrid from './CalendarGrid';
import EventList from './EventList';
import EventFormModal from './EventFormModal';
import GoogleCalendarCard from './GoogleCalendarCard';
import { monthRange } from './calendarUtils';
import type { EventFormData } from './schemas';
import PageHeader from '../../components/ui/PageHeader';
import QueryError from '../../components/ui/QueryError';
import { t } from '../../lib/i18n';
import { useConsumeNewParam } from '../../hooks/useConsumeNewParam';

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  not_configured: t('חיבור ליומן Google אינו מוגדר בשרת'),
  forbidden: t('רק בעל/ת המשפחה יכול/ה לחבר את יומן Google'),
  invalid_state: t('תוקף בקשת החיבור פג. נסו שוב'),
  no_refresh_token: t('Google לא אישר גישה מתמשכת. נסו שוב ואשרו את ההרשאות'),
  exchange_failed: t('ההתחברות ליומן Google נכשלה. נסו שוב'),
  access_denied: t('ההתחברות ליומן Google בוטלה'),
};

/** Reads and clears the `?google=` result the API redirects back with. */
const useGoogleCallbackToast = () => {
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('google');
    if (!result) return;

    if (result === 'connected') {
      toast.success(t('יומן Google חובר בהצלחה'));
    } else {
      const reason = params.get('reason') ?? '';
      toast.error(
        t('חיבור יומן Google נכשל'),
        GOOGLE_ERROR_MESSAGES[reason] ?? t('נסו שוב מאוחר יותר'),
      );
    }

    navigate('/app/calendar', { replace: true });
  }, [navigate, toast]);
};

/**
 * The family calendar: one month at a time, with the list of that month's events
 * underneath. The grid, the list and the dialog live next to this file.
 */
const CalendarPage = () => {
  const client = useQueryClient();
  const toast = useToast();
  useGoogleCallbackToast();
  const [currentDate, setCurrentDate] = useState(new Date());
  /** The day a new event starts on, or null while the dialog is closed. */
  const [formDate, setFormDate] = useState<string | null>(null);
  /** The event being edited, or null while creating a new one. */
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const range = monthRange(currentDate);

  const {
    data: events,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['calendar', year, month],
    queryFn: async () => {
      const response = await api.get<{ data: CalendarEvent[] }>(
        `/api/v1/calendar?start=${encodeURIComponent(range.start)}&end=${encodeURIComponent(
          range.end,
        )}`,
      );
      return response.data ?? [];
    },
  });

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ['calendar'] });
    void client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const eventPayload = (values: EventFormData) => ({
    title: values.title,
    description: values.description?.trim() ?? '',
    location: values.location?.trim() ?? '',
    category: values.category?.trim() ?? '',
    reminderMinutes: values.reminder === 'none' ? null : Number(values.reminder),
    startsAt: new Date(`${values.date}T${values.startTime}:00`).toISOString(),
    endsAt: new Date(`${values.date}T${values.endTime}:00`).toISOString(),
  });

  const createEvent = useMutation({
    mutationFn: (values: EventFormData) => api.post('/api/v1/calendar', eventPayload(values)),
    onSuccess: () => {
      invalidate();
      toast.success(t('האירוע נוצר'));
    },
    onError: (error) => toast.error(t('יצירת האירוע נכשלה'), errorMessage(error)),
  });

  const updateEvent = useMutation({
    mutationFn: ({ id, values }: { id: string; values: EventFormData }) =>
      api.patch(`/api/v1/calendar/${id}`, eventPayload(values)),
    onSuccess: () => {
      invalidate();
      toast.success(t('האירוע עודכן'));
    },
    onError: (error) => toast.error(t('עריכת האירוע נכשלה'), errorMessage(error)),
  });

  const deleteEvent = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/calendar/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(t('האירוע נמחק'));
    },
    onError: (error) => toast.error(t('מחיקת האירוע נכשלה'), errorMessage(error)),
  });

  const openForm = (date: Date) => {
    setEditingEvent(null);
    setFormDate(toDateInputValue(date));
  };

  // A quick action arrives as `/app/calendar?new=1`: open today's form at once.
  const openTodayFromLink = useCallback(() => {
    setEditingEvent(null);
    setFormDate(toDateInputValue(new Date()));
  }, []);
  useConsumeNewParam('1', openTodayFromLink);

  const openEditForm = (event: CalendarEvent) => {
    setEditingEvent(event);
    setFormDate(toDateInputValue(new Date(event.startsAt)));
  };

  const closeForm = () => {
    setFormDate(null);
    setEditingEvent(null);
  };

  const onSubmit = async (values: EventFormData) => {
    if (editingEvent) {
      await updateEvent.mutateAsync({ id: editingEvent.id, values });
    } else {
      await createEvent.mutateAsync(values);
    }
    closeForm();
  };

  return (
    <div>
      <PageHeader title={t('יומן משפחתי')}>
        <button type="button" className="btn-primary btn-sm" onClick={() => openForm(new Date())}>
          <IconPlus className="h-4 w-4" />
          {t('אירוע חדש')}
        </button>
      </PageHeader>

      <GoogleCalendarCard />

      {error && !events ? (
        <div className="card">
          <QueryError
            title={t('שגיאה בטעינת היומן')}
            onRetry={() => void refetch()}
            retrying={isFetching}
            compact
          />
        </div>
      ) : (
        <>
          <CalendarGrid
            currentDate={currentDate}
            events={events ?? []}
            isLoading={isLoading}
            hasError={Boolean(error)}
            onMonthChange={setCurrentDate}
            onSelectDay={openForm}
          />

          <EventList
            events={events ?? []}
            isDeleting={deleteEvent.isPending}
            deleteError={deleteEvent.error}
            onCreate={() => openForm(new Date())}
            onEdit={openEditForm}
            onDelete={(id) => deleteEvent.mutate(id)}
          />
        </>
      )}

      <EventFormModal
        open={formDate !== null}
        defaultDate={formDate ?? toDateInputValue()}
        event={editingEvent ?? undefined}
        isPending={createEvent.isPending || updateEvent.isPending}
        error={editingEvent ? updateEvent.error : createEvent.error}
        onClose={closeForm}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default CalendarPage;
