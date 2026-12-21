import type { ComponentType } from 'react';
import {
  IconBell,
  IconBrandGoogle,
  IconCalendarEvent,
  IconMapPin,
  IconNotes,
  IconPencil,
  IconTag,
} from '@tabler/icons-react';
import Modal from '../../../components/ui/Modal';
import { formatDate, formatDateTime, formatTime } from '../../../lib/format';
import type { CalendarEvent } from '../../../lib/types';
import { EVENT_DETAILS_TEXT, NO_REMINDER_LABEL, REMINDER_LABELS } from './constants';
import './style.scss';

interface EventDetailsModalProps {
  /** The event whose details are shown, or null while the popup is closed. */
  event: CalendarEvent | null;
  onClose: () => void;
  /** Opens the existing edit form for this event. */
  onEdit: (event: CalendarEvent) => void;
}

interface DetailRow {
  key: string;
  icon: ComponentType<{ className?: string }>;
  label?: string;
  value: string;
}

/** "21 Dec 2026 · 09:00–10:00", or full date-times when the event spans days. */
const whenLabel = (event: CalendarEvent): string => {
  if (event.isAllDay) {
    return `${formatDate(event.startsAt)} · ${EVENT_DETAILS_TEXT.allDay}`;
  }
  const sameDay = formatDate(event.startsAt) === formatDate(event.endsAt);
  return sameDay
    ? `${formatDate(event.startsAt)} · ${formatTime(event.startsAt)}–${formatTime(event.endsAt)}`
    : `${formatDateTime(event.startsAt)} – ${formatDateTime(event.endsAt)}`;
};

const detailRows = (event: CalendarEvent): DetailRow[] => {
  const rows: DetailRow[] = [
    { key: 'when', icon: IconCalendarEvent, value: whenLabel(event) },
  ];
  if (event.location) {
    rows.push({
      key: 'location',
      icon: IconMapPin,
      label: EVENT_DETAILS_TEXT.location,
      value: event.location,
    });
  }
  if (event.category) {
    rows.push({
      key: 'category',
      icon: IconTag,
      label: EVENT_DETAILS_TEXT.category,
      value: event.category,
    });
  }
  if (event.description) {
    rows.push({
      key: 'description',
      icon: IconNotes,
      label: EVENT_DETAILS_TEXT.description,
      value: event.description,
    });
  }
  rows.push({
    key: 'reminder',
    icon: IconBell,
    label: EVENT_DETAILS_TEXT.reminder,
    value:
      event.reminderMinutes == null
        ? NO_REMINDER_LABEL
        : (REMINDER_LABELS[event.reminderMinutes] ?? NO_REMINDER_LABEL),
  });
  if (event.source === 'GOOGLE' || event.syncedToGoogle) {
    rows.push({ key: 'source', icon: IconBrandGoogle, value: EVENT_DETAILS_TEXT.googleSource });
  }
  return rows;
};

/**
 * Read-only details for one calendar event, opened by clicking the event in
 * the month grid or the upcoming list. Editing hands over to the event form.
 * The shared Modal keeps the popup centered with the page behind it locked.
 */
const EventDetailsModal = ({ event, onClose, onEdit }: EventDetailsModalProps) => (
  <Modal
    open={event !== null}
    title={event?.title ?? EVENT_DETAILS_TEXT.title}
    onClose={onClose}
    footer={
      event && (
        <>
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => onEdit(event)}
          >
            <IconPencil className="event-details__edit-icon" aria-hidden="true" />
            {EVENT_DETAILS_TEXT.edit}
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
            {EVENT_DETAILS_TEXT.close}
          </button>
        </>
      )
    }
  >
    {event && (
      <div className="event-details">
        {detailRows(event).map(({ key, icon: Icon, label, value }) => (
          <div key={key} className="event-details__row">
            <Icon className="event-details__icon" />
            <span>
              {label && <span className="event-details__label">{label}</span>}
              <span className="event-details__value">{value}</span>
            </span>
          </div>
        ))}
      </div>
    )}
  </Modal>
);

export default EventDetailsModal;
