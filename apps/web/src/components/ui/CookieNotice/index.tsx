import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import { IconCookie } from '@tabler/icons-react';
import { gsap, isMotionReduced } from '../../../lib/motion';
import {
  COOKIE_NOTICE_DELAY_MS,
  hasSeenCookieNotice,
  rememberCookieNotice,
} from '../../../lib/cookieNotice';
import { t } from '../../../lib/i18n';

/**
 * A notice, not a consent wall.
 *
 * Inside the app the site sets exactly one cookie — the HttpOnly session
 * cookie that keeps a signed-in person signed in; the public pages also
 * carry Google Analytics measurement cookies. Strictly necessary cookies
 * are exempt from the
 * consent requirement, so asking for permission would suggest a choice that
 * does not exist. What is required is to say what is stored and why, which is
 * what this does, once, with the privacy policy one click away.
 */
const CookieNotice = () => {
  const { pathname } = useLocation();
  const isApp = pathname.startsWith('/app');
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hasSeenCookieNotice()) return;

    const timer = window.setTimeout(() => setIsVisible(true), COOKIE_NOTICE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useGSAP(
    () => {
      if (!isVisible || !cardRef.current || isMotionReduced()) return;

      gsap.from(cardRef.current, {
        opacity: 0,
        y: 14,
        duration: 0.35,
        ease: 'power2.out',
      });
    },
    { dependencies: [isVisible] },
  );

  const dismiss = () => {
    rememberCookieNotice();

    const element = cardRef.current;
    if (!element || isMotionReduced()) {
      setIsVisible(false);
      return;
    }

    gsap.to(element, {
      opacity: 0,
      y: 10,
      duration: 0.2,
      ease: 'power1.in',
      onComplete: () => setIsVisible(false),
    });
  };

  if (!isVisible) return null;

  return (
    <div
      ref={cardRef}
      role="region"
      aria-label={t('שימוש בעוגיות')}
      // A compact strip, not a card: the previous tall card covered the hero
      // and hid the submit button on the sign-in and sign-up screens until it
      // was dismissed.
      className={`fixed start-4 end-20 z-[950] mx-auto max-h-[calc(100dvh-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-12 border border-border bg-surface p-3 shadow-modal lg:end-4 lg:bottom-6 print:hidden ${
        isApp ? 'bottom-20' : 'bottom-4'
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sage-light sm:flex"
          aria-hidden="true"
        >
          <IconCookie className="h-4 w-4 text-forest-text" />
        </span>

        <p className="flex-1 text-xs leading-relaxed text-ink-secondary">
          <span className="font-semibold text-ink">{t('עוגייה אחת, והיא הכרחית.')} </span>
          {t('שלנו שומרת עוגיית התחברות חיונית, ובדפים הציבוריים בלבד גם מדידת כניסות של Google Analytics. בלי פרסום. פרטים ב')}
          <Link
            to="/privacy"
            className="text-forest-text underline underline-offset-2 hover:text-forest-text"
          >
            {t('מדיניות הפרטיות')}
          </Link>
          .
        </p>

        <button type="button" onClick={dismiss} className="btn-primary btn-sm shrink-0">
          {t('הבנתי')}
        </button>
      </div>
    </div>
  );
};

export default CookieNotice;
