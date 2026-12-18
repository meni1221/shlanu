import { useEffect, useState } from 'react';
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

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  not_configured: 'חיבור ליומן Google אינו מוגדר בשרת',
  forbidden: 'רק בעל/ת המשפחה יכול/ה לחבר את יומן Google',
  invalid_state: 'תוקף בקשת החיבור פג. נסו שוב',
  no_refresh_token: 'Google לא אישר גישה מתמשכת. נסו שוב ואשרו את ההרשאות',
  exchange_failed: 'ההתחברות ליומן Google נכשלה. נסו שוב',
  access_denied: 'ההתחברות ליומן Google בוטלה',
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
      toast.success('יומן Google חובר בהצלחה');
    } else {
      const reason = params.get('reason') ?? '';
      toast.error(
        'חיבור יומן Google נכשל',
        GOOGLE_ERROR_MESSAGES[reason] ?? 'נסו שוב מאוחר יותר'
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

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const range = monthRange(currentDate);

  const {
    data: events,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['calendar', year, month],
    queryFn: async () => {
      const response = await api.get<{ data: CalendarEvent[] }>(
        `/api/v1/calendar?start=${encodeURIComponent(range.start)}&end=${encodeURIComponent(
          range.end
        )}`
      );
      return response.data ?? [];
    },
  });

  const invalidate = () => {
    void client.invalidateQueries({ queryKey: ['calendar'] });
    void client.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createEvent = useMutation({
    mutationFn: (values: EventFormData) =>
      api.post('/api/v1/calendar', {
        title: values.title,
        description: values.description?.trim() || undefined,
        location: values.location?.trim() || undefined,
        category: values.category?.trim() || undefined,
        reminderMinutes: values.reminder === 'none' ? null : Number(values.reminder),
        startsAt: new Date(`${values.date}T${values.startTime}:00`).toISOString(),
        endsAt: new Date(`${values.date}T${values.endTime}:00`).toISOString(),
      }),
    onSuccess: () => {
      invalidate();
      toast.success('האירוע נוצר');
    },
    onError: (error) => toast.error('יצירת האירוע נכשלה', errorMessage(error)),
  });

  const deleteEvent = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/calendar/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success('האירוע נמחק');
    },
    onError: (error) => toast.error('מחיקת האירוע נכשלה', errorMessage(error)),
  });

  const openForm = (date: Date) => setFormDate(toDateInputValue(date));

  const onSubmit = async (values: EventFormData) => {
    await createEvent.mutateAsync(values);
    setFormDate(null);
  };

  return (
    <div>
      <PageHeader title="יומן משפחתי">
        <button type="button" className="btn-primary btn-sm" onClick={() => openForm(new Date())}>
          <IconPlus className="h-4 w-4" />
          אירוע חדש
        </button>
      </PageHeader>

      <GoogleCalendarCard />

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
        onDelete={(id) => deleteEvent.mutate(id)}
      />

      <EventFormModal
        open={formDate !== null}
        defaultDate={formDate ?? toDateInputValue()}
        isPending={createEvent.isPending}
        error={createEvent.error}
        onClose={() => setFormDate(null)}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default CalendarPage;
