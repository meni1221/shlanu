import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import QueryError from '../../components/ui/QueryError';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import type { DashboardPayload } from '../../lib/types';
import TasksCard from './TasksCard';
import EventsCard from './EventsCard';
import BudgetCard from './BudgetCard';
import BabyCard from './BabyCard';
import AddBabyCard from './AddBabyCard';
import ShoppingCard from './ShoppingCard';
import QuickActions from './QuickActions';
import CheapestBasketCard from '../ShoppingPage/CheapestBasketCard';
import { t } from '../../lib/i18n';

const fetchDashboard = async (): Promise<DashboardPayload> => {
  return api.get<DashboardPayload>('/api/v1/dashboard');
};

/**
 * The first screen after login: what is due, what is happening, and shortcuts.
 * Each card lives next to this file.
 */
const DashboardPage = () => {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboard,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <QueryError
        title={t('שגיאה בטעינת הנתונים')}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  const today = new Date().toLocaleDateString('he-IL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div>
      <div className="page-header mb-3">
        <div>
          <h1 className="page-title">{t('סקירה כללית')}</h1>
          <p className="text-sm text-ink-secondary">{today}</p>
        </div>
      </div>

      <QuickActions />

      <CheapestBasketCard />

      {/* Shopping first: the list people add to all day, right under the actions. */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <ShoppingCard />
        <TasksCard tasks={data?.tasks.today ?? []} overdueCount={data?.tasks.overdue.length ?? 0} />
        <EventsCard events={data?.events.today ?? []} />
        <BudgetCard budget={data?.budget} />
        {data && data.babyLogs.profiles.length === 0 ? (
          <AddBabyCard />
        ) : (
          <BabyCard babyLogs={data?.babyLogs ?? { recent: [], profiles: [] }} />
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
