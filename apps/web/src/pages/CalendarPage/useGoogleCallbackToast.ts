import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../hooks/useToast';
import { CALENDAR_PAGE_TEXT, GOOGLE_ERROR_MESSAGES } from './constants';

/** Reads and clears the `?google=` result the API redirects back with. */
export const useGoogleCallbackToast = () => {
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('google');
    if (!result) return;

    if (result === 'connected') {
      toast.success(CALENDAR_PAGE_TEXT.googleConnected);
    } else {
      const reason = params.get('reason') ?? '';
      toast.error(
        CALENDAR_PAGE_TEXT.googleConnectFailed,
        GOOGLE_ERROR_MESSAGES[reason] ?? CALENDAR_PAGE_TEXT.googleRetryLater,
      );
    }

    navigate('/app/calendar', { replace: true });
  }, [navigate, toast]);
};
