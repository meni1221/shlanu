import { IconCalendar, IconPencil } from '@tabler/icons-react';
import DeleteButton from '../../../components/ui/DeleteButton';
import EmptyState from '../../../components/ui/EmptyState';
import { formatTime } from '../../../lib/format';
import type { CalendarEvent } from '../../../lib/types';
import { t } from '../../../lib/i18n';
import { pastEventsToday, upcomingEvents } from '../calendarUtils';
import './style.scss';

interface EventListProps {
  events: CalendarEvent[];
  /** A deletion is in flight, so every delete button waits. */
  isDeleting: boolean;
  /** Mutation error of the deletion, shown when it happened. */
  deleteError: unknown;
  onEdit: (event: CalendarEvent) => void;
  onDelete: (id: string) => void;
  /** Clicking the row itself opens that event's details. */
  onSelect: (event: CalendarEvent) => void;
}

interface EventRowProps extends Omit<EventListProps, 'events' | 'deleteError'> {
  event: CalendarEvent;
  /** Already ended today: shown dimmed under the "Past" heading. */
  isPast?: boolean;
}

const EventRow = ({ event, isPast, isDeleting, onEdit, onDelete, onSelect }: EventRowProps) => (
  <li
    className={`card flex flex-wrap items-center gap-3 py-3${isPast ? ' event-list__past' : ''}`}
  >
    <button
      type="button"
      className="event-list__open basis-48"
      onClick={() => onSelect(event)}
      aria-label={t('פרטי האירוע "{0}"', [event.title])}
    >
      <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-4 bg-sand text-[10px] leading-tight text-ink">
        <span className="font-bold">{new Date(event.startsAt).getDate()}</span>
        <span>{formatTime(event.startsAt)}</span>
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink">{event.title}</span>
        <span className="block text-xs text-ink-secondary">
          {formatTime(event.startsAt)}–{formatTime(event.endsAt)}
          {event.location && <> · {event.location}</>}
          {event.category && <> · {event.category}</>}
          {event.source === 'GOOGLE' && <> · Google</>}
        </span>
      </span>
    </button>

    <button
      type="button"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-cream hover:text-ink"
      aria-label={t('עריכת האירוע "{0}"', [event.title])}
      onClick={() => onEdit(event)}
    >
      <IconPencil className="h-4 w-4" />
    </button>

    <DeleteButton
      itemLabel={t(t('האירוע "{0}"'), [event.title])}
      confirmDescription={
        event.syncedToGoogle
          ? t(
              'למחוק את האירוע "{0}"? האירוע מסונכרן עם Google, והמחיקה תמחק אותו גם מיומן Google. אי אפשר לבטל את הפעולה.',
              [event.title],
            )
          : undefined
      }
      disabled={isDeleting}
      onConfirm={() => onDelete(event.id)}
    />
  </li>
);

/**
 * The events under the calendar grid: upcoming ones first, then today's
 * events that already ended under a "Past" heading, dimmed. Earlier days
 * are not repeated.
 */
const EventList = ({
  events: allEvents,
  isDeleting,
  deleteError,
  onEdit,
  onDelete,
  onSelect,
}: EventListProps) => {
  const events = upcomingEvents(allEvents);
  const pastEvents = pastEventsToday(allEvents);
  const rowProps = { isDeleting, onEdit, onDelete, onSelect };

  return (
    <div className="mt-6">
      <h2 className="section-title mb-3">{t('אירועים קרובים')}</h2>

      {Boolean(deleteError) && (
        <p className="mb-3 text-sm text-error" role="alert">
          {deleteError instanceof Error ? deleteError.message : t(t('המחיקה נכשלה'))}
        </p>
      )}

      {events.length === 0 && pastEvents.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={IconCalendar}
            title={t('אין אירועים קרובים')}
            description={t('הוסיפו אירוע כדי שכולם במשפחה יראו')}
          />
        </div>
      ) : (
        <>
          {events.length > 0 && (
            <ul className="space-y-2">
              {events.map((event) => (
                <EventRow key={event.id} event={event} {...rowProps} />
              ))}
            </ul>
          )}

          {pastEvents.length > 0 && (
            <>
              <div className="event-list__past-heading">
                <h3>{t('עבר')}</h3>
              </div>
              <ul className="space-y-2">
                {pastEvents.map((event) => (
                  <EventRow key={event.id} event={event} isPast {...rowProps} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default EventList;
