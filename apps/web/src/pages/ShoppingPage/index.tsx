import PageHeader from '../../components/ui/PageHeader';
import ShoppingCard from '../DashboardPage/ShoppingCard';
import CheapestBasketCard from './CheapestBasketCard';
import { t } from '../../lib/i18n';

/**
 * The shopping list on its own screen: the bottom panel sends families
 * without a baby here instead of to the baby routine, so the list people
 * open at the supermarket is one tap away.
 */
const ShoppingPage = () => {
  return (
    <div>
      <PageHeader title={t('קניות')} subtitle={t('רשימת הקניות המשותפת של הבית')} />
      <CheapestBasketCard />
      <ShoppingCard />
    </div>
  );
};

export default ShoppingPage;
