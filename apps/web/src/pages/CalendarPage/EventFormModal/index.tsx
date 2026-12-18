import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import CategoryPicker from '../../../components/ui/CategoryPicker';
import Modal from '../../../components/ui/Modal';
import { eventSchema, type EventFormData } from '../schemas';
import ReminderSelect from './ReminderSelect';
import { toDateInputValue, toDateTimeInputValue } from '../../../lib/format';
import type { CalendarEvent } from '../../../lib/types';
import { t } from '../../../lib/i18n';

interface EventFormModalProps {
  open: boolean;
  /** The day the event starts on, pre-filled from the clicked cell. */
  defaultDate: string;
  /** The event being edited; omitted when creating a new one. */
  event?: CalendarEvent;
  isPending: boolean;
  /** Mutation error, shown inline when it happened. */
  error: unknown;
  onClose: () => void;
  onSubmit: (values: EventFormData) => void;
}

/** Dialog for adding one calendar event, or editing the given one. */
const EventFormModal = ({
  open,
  defaultDate,
  event,
  isPending,
  error,
  onClose,
  onSubmit,
}: EventFormModalProps) => {
  const form = useForm<EventFormData>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: '',
      date: defaultDate,
      startTime: '09:00',
      endTime: '10:00',
      location: '',
      category: '',
      description: '',
      reminder: '60',
    },
  });

  // Creating starts blank on the clicked day; editing starts from the event.
  useEffect(() => {
    if (open) {
      form.reset(
        event
          ? {
              title: event.title,
              date: toDateInputValue(new Date(event.startsAt)),
              startTime: toDateTimeInputValue(new Date(event.startsAt)).slice(11),
              endTime: toDateTimeInputValue(new Date(event.endsAt)).slice(11),
              location: event.location ?? '',
              category: event.category ?? '',
              description: event.description ?? '',
              reminder:
                event.reminderMinutes === 15 ||
                event.reminderMinutes === 60 ||
                event.reminderMinutes === 1440
                  ? (String(event.reminderMinutes) as EventFormData['reminder'])
                  : event.reminderMinutes == null
                    ? 'none'
                    : '60',
            }
          : {
              title: '',
              date: defaultDate,
              startTime: '09:00',
              endTime: '10:00',
              location: '',
              category: '',
              description: '',
              reminder: '60',
            },
      );
    }
  }, [open, defaultDate, event, form]);

  const { errors } = form.formState;

  return (
    <Modal
      open={open}
      title={event ? t('עריכת אירוע') : t('אירוע חדש')}
      onClose={onClose}
      footer={
        <>
          <button
            type="submit"
            form="event-form"
            className="btn-primary btn-sm"
            disabled={form.formState.isSubmitting || isPending}
          >
            {isPending ? t('שומר…') : event ? t('שמירת שינויים') : t('יצירת אירוע')}
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
            {t('ביטול')}
          </button>
        </>
      }
    >
      <form id="event-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="event-title" className="label">
            {t('שם האירוע')}
          </label>
          <input
            id="event-title"
            className={`input ${errors.title ? 'input-error' : ''}`}
            {...form.register('title')}
          />
          {errors.title && <p className="mt-1 text-xs text-error">{errors.title.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="event-date" className="label">
              {t('תאריך')}
            </label>
            <input id="event-date" type="date" className="input" {...form.register('date')} />
          </div>
          <div>
            <label htmlFor="event-start" className="label">
              {t('משעה')}
            </label>
            <input id="event-start" type="time" className="input" {...form.register('startTime')} />
          </div>
          <div>
            <label htmlFor="event-end" className="label">
              {t('עד שעה')}
            </label>
            <input id="event-end" type="time" className="input" {...form.register('endTime')} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-location" className="label">
              {t('מקום')}
            </label>
            <input id="event-location" className="input" {...form.register('location')} />
          </div>
          <Controller
            control={form.control}
            name="reminder"
            render={({ field }) => (
              <ReminderSelect value={field.value} onChange={field.onChange} />
            )}
          />
        </div>

        <Controller
          control={form.control}
          name="category"
          render={({ field }) => (
            <CategoryPicker
              id="event-category"
              kind="event"
              value={field.value ?? ''}
              onChange={field.onChange}
              error={errors.category?.message}
            />
          )}
        />

        <div>
          <label htmlFor="event-description" className="label">
            {t('תיאור')}
          </label>
          <textarea
            id="event-description"
            rows={3}
            className="input"
            {...form.register('description')}
          />
        </div>

        {(errors.date || errors.startTime || errors.endTime) && (
          <p className="text-xs text-error" role="alert">
            {t('נדרשים תאריך ושעות התחלה וסיום')}
          </p>
        )}

        {Boolean(error) && (
          <p className="text-xs text-error" role="alert">
            {error instanceof Error ? error.message : t('שמירת האירוע נכשלה')}
          </p>
        )}
      </form>
    </Modal>
  );
};

export default EventFormModal;
