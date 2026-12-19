import { useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { greetingForHour } from '../../../lib/greeting';
import { t } from '../../../lib/i18n';

/**
 * A time-of-day greeting with the user's first name, shown above the
 * content of every signed-in screen. Re-checks the hour every minute so
 * a screen left open across a boundary (say, into the evening) follows.
 */
const Greeting = () => {
  const { user } = useAuth();
  const [hour, setHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const timer = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const firstName = user?.displayName?.trim().split(/\s+/)[0];
  const greeting = t(greetingForHour(hour));

  return (
    <p className="mb-3 text-base font-semibold text-ink">
      {firstName ? `${greeting}, ${firstName}` : greeting}
    </p>
  );
};

export default Greeting;
