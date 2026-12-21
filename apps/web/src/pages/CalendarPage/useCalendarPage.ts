import { useCallback, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/errorMessage';
import { toDateInputValue } from '../../lib/format';
import { useToast } from '../../hooks/useToast';
import { useConsumeNewParam } from '../../hooks/useConsumeNewParam';
import type { CalendarEvent } from '../../lib/types';
import { monthRange } from './calendarUtils';
import type { EventFormData } from './schemas';
import { CALENDAR_PAGE_TEXT } from './constants';
import { useGoogleCallbackToast } from './useGoogleCallbackToast';

const eventPayload = (values: EventFormData) => ({
  title: values.title,
  description: values.description?.trim() ?? '',
  location: values.location?.trim() ?? '',
  category: values.category?.trim() ?? '',
  reminderMinutes: values.reminder === 'none' ? null : Number(values.reminder),
  startsAt: new Date(`${values.date}T${values.startTime}:00`).toISOString(),
  endsAt: new Date(`${values.date}T${values.endTime}:00`).toISOString(),
});

/**
 * Everything the calendar screen needs from the server: the visible month's
 * events, every mutation with its toast, and the form state. The page
 * component only lays the pieces out.
 */
export const useCalendarPage = () => {
  const client = useQueryClient();
  const toast = useToast();
  useGoogleCallbackToast();
  const [currentDate, setCurrentDate] = useState(new Date());
  /** The day a new event starts on, or null while the dialog is closed. */
  const [formDate, setFormDate] = useState<string | null>(null);
  /** The event being edited, or null while creating a new one. */
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  /** The event whose details popup is open, or null while it is closed. */
  const [detailsEvent, setDetailsEvent] = useState<CalendarEvent | null>(null);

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

  const createEvent = useMutation({
    mutationFn: (values: EventFormData) => api.post('/api/v1/calendar', eventPayload(values)),
    onSuccess: () => {
      invalidate();
      toast.success(CALENDAR_PAGE_TEXT.created);
    },
    onError: (error) => toast.error(CALENDAR_PAGE_TEXT.createFailed, errorMessage(error)),
  });

  const updateEvent = useMutation({
    mutationFn: ({ id, values }: { id: string; values: EventFormData }) =>
      api.patch(`/api/v1/calendar/${id}`, eventPayload(values)),
    onSuccess: () => {
      invalidate();
      toast.success(CALENDAR_PAGE_TEXT.updated);
    },
    onError: (error) => toast.error(CALENDAR_PAGE_TEXT.updateFailed, errorMessage(error)),
  });

  const deleteEvent = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/calendar/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(CALENDAR_PAGE_TEXT.deleted);
    },
    onError: (error) => toast.error(CALENDAR_PAGE_TEXT.deleteFailed, errorMessage(error)),
  });

  const openForm = useCallback((date: Date) => {
    setEditingEvent(null);
    setFormDate(toDateInputValue(date));
  }, []);

  // A quick action arrives as `/app/calendar?new=1`: open today's form at once.
  const openTodayFromLink = useCallback(() => openForm(new Date()), [openForm]);
  useConsumeNewParam('1', openTodayFromLink);

  const openEditForm = useCallback((event: CalendarEvent) => {
    setEditingEvent(event);
    setFormDate(toDateInputValue(new Date(event.startsAt)));
  }, []);

  /** Clicking a calendar item opens its details; editing starts from there. */
  const openEventDetails = useCallback((event: CalendarEvent) => {
    setDetailsEvent(event);
  }, []);

  const closeEventDetails = useCallback(() => {
    setDetailsEvent(null);
  }, []);

  const editDetailsEvent = useCallback(
    (event: CalendarEvent) => {
      setDetailsEvent(null);
      openEditForm(event);
    },
    [openEditForm],
  );

  const closeForm = useCallback(() => {
    setFormDate(null);
    setEditingEvent(null);
  }, []);

  const onSubmit = async (values: EventFormData) => {
    if (editingEvent) {
      await updateEvent.mutateAsync({ id: editingEvent.id, values });
    } else {
      await createEvent.mutateAsync(values);
    }
    closeForm();
  };

  return {
    currentDate,
    setCurrentDate,
    events: events ?? [],
    hasEvents: Boolean(events),
    isLoading,
    error,
    refetch,
    isFetching,
    formDate,
    editingEvent,
    openForm,
    openEditForm,
    detailsEvent,
    openEventDetails,
    closeEventDetails,
    editDetailsEvent,
    closeForm,
    onSubmit,
    isFormPending: createEvent.isPending || updateEvent.isPending,
    formError: editingEvent ? updateEvent.error : createEvent.error,
    deleteEvent,
  };
};
