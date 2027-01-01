import { NavLink, useLocation } from 'react-router-dom';
import { useCaregiverBabies } from '../../../hooks/useCaregiverBabies';
import { t } from '../../../lib/i18n';

/**
 * "הבית שלי | התינוקות שלי" — one account, two modes. The switch renders
 * only for a user who was invited as a caregiver to at least one baby;
 * everyone else never sees it and the app stays exactly as it was.
 */
const ModeSwitch = () => {
  const { isCaregiver } = useCaregiverBabies();
  const { pathname } = useLocation();
  if (!isCaregiver) return null;

  const caregiverMode = pathname.startsWith('/app/caregiver');
  const base =
    'flex-1 rounded-full px-4 py-2 text-center text-sm transition-colors sm:flex-none';
  const active = 'bg-forest font-bold text-white';
  const idle = 'font-medium text-ink-secondary';

  return (
    <div
      className="mb-4 flex rounded-full border border-border bg-surface p-1"
      role="tablist"
      aria-label={t('הבית שלי')}
    >
      <NavLink to="/app" end className={`${base} ${caregiverMode ? idle : active}`}>
        {t('הבית שלי')}
      </NavLink>
      <NavLink
        to="/app/caregiver"
        className={`${base} ${caregiverMode ? active : idle}`}
      >
        {t('התינוקות שלי')}
      </NavLink>
    </div>
  );
};

export default ModeSwitch;
