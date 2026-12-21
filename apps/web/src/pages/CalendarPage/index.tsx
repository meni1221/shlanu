import { IconPlus } from '@tabler/icons-react';
import { toDateInputValue } from '../../lib/format';
import CalendarGrid from './CalendarGrid';
import EventList from './EventList';
import EventFormModal from './EventFormModal';
import EventDetailsModal from './EventDetailsModal';
import GoogleCalendarCard from '../../components/GoogleCalendarCard';
import PageHeader from '../../components/ui/PageHeader';
import QueryError from '../../components/ui/QueryError';
import { useCalendarPage } from './useCalendarPage';
import { CALENDAR_PAGE_TEXT } from './constants';
import './style.scss';

/**
 * The family calendar: one month at a time, with the list of that month's
 * events underneath. The grid, the list and the dialog live next to this
 * file; data and mutations live in useCalendarPage, strings in
 * constants.ts and styling in style.scss.
 */
const CalendarPage = () => {
  const {
    currentDate,
    setCurrentDate,
    events,
    hasEvents,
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
    isFormPending,
    formError,
    deleteEvent,
  } = useCalendarPage();

  return (
    <div>
      <PageHeader title={CALENDAR_PAGE_TEXT.title}>
        <button
          type="button"
          className="btn-primary btn-sm"
          onClick={() => openForm(new Date())}
        >
          <IconPlus className="calendar-page__icon" />
          {CALENDAR_PAGE_TEXT.newEvent}
        </button>
      </PageHeader>

      <GoogleCalendarCard />

      {error && !hasEvents ? (
        <div className="card">
          <QueryError
            title={CALENDAR_PAGE_TEXT.loadError}
            onRetry={() => void refetch()}
            retrying={isFetching}
            compact
          />
        </div>
      ) : (
        <>
          <CalendarGrid
            currentDate={currentDate}
            events={events}
            isLoading={isLoading}
            hasError={Boolean(error)}
            onMonthChange={setCurrentDate}
            onSelectDay={openForm}
            onSelectEvent={openEventDetails}
          />

          <EventList
            events={events}
            isDeleting={deleteEvent.isPending}
            deleteError={deleteEvent.error}
            onEdit={openEditForm}
            onDelete={(id) => deleteEvent.mutate(id)}
            onSelect={openEventDetails}
          />
        </>
      )}

      <EventDetailsModal
        event={detailsEvent}
        onClose={closeEventDetails}
        onEdit={editDetailsEvent}
      />

      <EventFormModal
        open={formDate !== null}
        defaultDate={formDate ?? toDateInputValue()}
        event={editingEvent ?? undefined}
        isPending={isFormPending}
        error={formError}
        onClose={closeForm}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default CalendarPage;
