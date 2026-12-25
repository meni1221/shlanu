import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';
import { formatMonth, formatTime } from '../../../lib/format';
import type { CalendarEvent } from '../../../lib/types';
import { WEEKDAYS, dayKey } from '../calendarUtils';
import { t } from '../../../lib/i18n';
import './style.scss';

interface CalendarGridProps {
  /** Any day inside the month being shown. */
  currentDate: Date;
  events: CalendarEvent[];
  isLoading: boolean;
  hasError: boolean;
  onMonthChange: (date: Date) => void;
  /** Clicking a day number opens the event form for that day. */
  onSelectDay: (date: Date) => void;
  /** Clicking an event chip opens that event's details. */
  onSelectEvent: (event: CalendarEvent) => void;
}

/** The month card: navigation, weekday header and the day cells. */
const CalendarGrid = ({
  currentDate,
  events,
  isLoading,
  hasError,
  onMonthChange,
  onSelectDay,
  onSelectEvent,
}: CalendarGridProps) => {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const key = dayKey(event.startsAt);
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = dayKey(new Date());

  const cells: ReactNode[] = [];
  for (let index = 0; index < firstWeekday; index += 1) {
    cells.push(<div key={`empty-${index}`} aria-hidden="true" />);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const key = dayKey(date);
    const dayEvents = eventsByDay.get(key) ?? [];
    const isToday = key === today;

    cells.push(
      <div
        key={key}
        className={`flex min-h-[4.5rem] flex-col gap-1 rounded-4 border p-1 text-xs ${
          isToday ? 'border-forest-text bg-sage-light' : 'border-border bg-surface'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectDay(date)}
          className={`self-start rounded-4 px-1.5 py-0.5 font-medium transition-colors hover:bg-cream ${
            isToday ? 'text-forest-text' : 'text-ink'
          }`}
          aria-label={t('הוספת אירוע ב-{0}', [date.toLocaleDateString('he-IL')])}
        >
          {day}
        </button>

        {dayEvents.slice(0, 2).map((event) => (
          <button
            key={event.id}
            type="button"
            className="calendar-grid__event"
            onClick={() => onSelectEvent(event)}
            aria-label={t('פרטי האירוע "{0}"', [event.title])}
            title={`${formatTime(event.startsAt)} ${event.title}${
              event.source === 'GOOGLE' ? ' · Google' : ''
            }`}
          >
            {formatTime(event.startsAt)} {event.title}
            {event.source === 'GOOGLE' ? ' · Google' : ''}
          </button>
        ))}
        {dayEvents.length > 2 && (
          <span className="px-1 text-[11px] text-ink-secondary">
            +{dayEvents.length - 2} {t('נוספים')}
          </span>
        )}
      </div>,
    );
  }

  return (
    <div className="card">
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onMonthChange(new Date(year, month - 1, 1))}
          className="btn-ghost btn-sm"
          aria-label={t('חודש קודם')}
        >
          <IconChevronRight className="h-4 w-4" />
        </button>
        <h2 className="text-lg font-semibold text-ink">{formatMonth(currentDate)}</h2>
        <button
          type="button"
          onClick={() => onMonthChange(new Date(year, month + 1, 1))}
          className="btn-ghost btn-sm"
          aria-label={t('חודש הבא')}
        >
          <IconChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-ink-secondary">
        {WEEKDAYS.map((weekday) => (
          <div key={weekday} className="py-2">
            {weekday}
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-10">
          <LoadingSpinner />
        </div>
      ) : hasError ? (
        <p className="py-6 text-center text-sm text-error">{t('שגיאה בטעינת היומן')}</p>
      ) : (
        <div className="grid grid-cols-7 gap-1">{cells}</div>
      )}
    </div>
  );
};

export default CalendarGrid;
