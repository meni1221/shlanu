import { useEffect, useState } from 'react';
import { IconBellRinging, IconCalendar, IconMapPin, IconRobot, IconShieldLock } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';
import { PERMISSIONS_TEXT as TEXT } from './constants';
import './style.scss';

type PermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported' | 'loading';

const statusLabel = (state: PermissionState): string =>
  state === 'loading' ? t(TEXT.loading) : t(TEXT[state]);

const PermissionsSection = () => {
  const [location, setLocation] = useState<PermissionState>('loading');
  const [notifications, setNotifications] = useState<PermissionState>('loading');
  const [google, setGoogle] = useState<PermissionState>('loading');
  const [ai, setAi] = useState<PermissionState>('loading');

  useEffect(() => {
    let cancelled = false;
    const query = async (name: PermissionName, set: (s: PermissionState) => void) => {
      try {
        const result = await navigator.permissions.query({ name });
        if (!cancelled) set(result.state);
        result.onchange = () => { if (!cancelled) set(result.state); };
      } catch { if (!cancelled) set('unsupported'); }
    };
    if (!navigator.geolocation) setLocation('unsupported');
    else void query('geolocation', setLocation);
    if (typeof Notification === 'undefined') setNotifications('unsupported');
    else setNotifications(Notification.permission === 'default' ? 'prompt' : Notification.permission);
    void api.get<{ data: { connected: boolean } }>('/api/v1/calendar/google/status')
      .then((r) => { if (!cancelled) setGoogle(r.data.connected ? 'granted' : 'prompt'); })
      .catch(() => { if (!cancelled) setGoogle('unsupported'); });
    void api.get<Array<{ revokedAt: string | null; expiresAt: string | null }>>('/api/v1/agent/tokens')
      .then((tokens) => {
        const active = tokens.some((token) => !token.revokedAt && (!token.expiresAt || new Date(token.expiresAt).getTime() > Date.now()));
        if (!cancelled) setAi(active ? 'granted' : 'prompt');
      })
      .catch(() => { if (!cancelled) setAi('unsupported'); });
    return () => { cancelled = true; };
  }, []);

  const requestLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      () => setLocation('granted'),
      () => setLocation('denied'),
      { timeout: 10000 },
    );
  };

  const rows = [
    { icon: IconMapPin, label: t(TEXT.location), note: location === 'denied' ? t(TEXT.deniedNote) : t(TEXT.locationNote), status: statusLabel(location), action: location === 'prompt' ? <button type="button" className="btn-secondary btn-sm" onClick={requestLocation}>{t(TEXT.request)}</button> : undefined },
    { icon: IconBellRinging, label: t(TEXT.notifications), note: t(TEXT.managedBelow), status: statusLabel(notifications) },
    { icon: IconCalendar, label: t(TEXT.google), note: t(TEXT.managedBelow), status: google === 'loading' ? t(TEXT.loading) : google === 'granted' ? t(TEXT.connected) : t(TEXT.notConnected) },
    { icon: IconRobot, label: t(TEXT.ai), note: t(TEXT.managedBelow), status: ai === 'loading' ? t(TEXT.loading) : ai === 'granted' ? t(TEXT.activeToken) : t(TEXT.noToken) },
  ];

  return (
    <SectionCard title={t(TEXT.title)} description={t(TEXT.description)} icon={IconShieldLock}>
      <div className="permissions-section__rows">
        {rows.map(({ icon: Icon, label, note, status, action }) => (
          <div key={label} className="permissions-section__row">
            <span className="permissions-section__icon" aria-hidden="true"><Icon className="h-4 w-4" /></span>
            <div className="permissions-section__body">
              <p className="permissions-section__label">{label}</p>
              <p className="permissions-section__note">{note}</p>
            </div>
            {action ?? <span className="permissions-section__status">{status}</span>}
          </div>
        ))}
      </div>
    </SectionCard>
  );
};

export default PermissionsSection;
