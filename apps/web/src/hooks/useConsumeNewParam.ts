import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Consumes a `?new=<value>` deep link once: runs `onConsume` (usually opening
 * a creation form) and removes the parameter, preserving any others, so a
 * refresh or a back navigation does not reopen the form. Quick actions on
 * the dashboard link here instead of only navigating to the page.
 */
export const useConsumeNewParam = (value: string, onConsume: () => void) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldConsume = searchParams.get('new') === value;

  useEffect(() => {
    if (!shouldConsume) return;
    onConsume();
    const next = new URLSearchParams(searchParams);
    next.delete('new');
    setSearchParams(next, { replace: true });
  }, [shouldConsume, searchParams, setSearchParams, onConsume]);
};
