import { useEffect, useState } from 'react';
// The vertical story cut already lives in the repo docs; importing it lets
// Vite emit it as a hashed asset instead of duplicating a 5MB file.
import verticalTutorialUrl from '../../../../../../../docs/videos/stories/shlanu-tutorial-90s-1080x1920.mp4?url';
import { t } from '../../../../lib/i18n';

/** Phones get the vertical story cut; larger screens get the wide tutorial. */
const MOBILE_QUERY = '(max-width: 640px)';

const useIsMobileScreen = () => {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches,
  );

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    setIsMobile(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return isMobile;
};

/**
 * The tutorial video for the guided tour, matched to the device: the
 * 1080x1920 vertical cut on phones, the wide cut on desktop. Only the
 * chosen file is loaded, and only its metadata until play is pressed.
 */
const TourVideo = () => {
  const isMobile = useIsMobileScreen();

  return (
    <div
      className={`overflow-hidden rounded-12 border border-border bg-ink ${
        isMobile ? 'mx-auto w-full max-w-[min(20rem,calc((100dvh-16rem)*9/16))]' : ''
      }`}
    >
      <video
        key={isMobile ? 'vertical' : 'wide'}
        className={isMobile ? 'aspect-[9/16] w-full' : 'aspect-video w-full'}
        controls
        playsInline
        preload="metadata"
        poster={isMobile ? undefined : '/videos/tutorial-poster.jpg'}
        aria-label={t('סרטון הדרכה על השימוש בשלנו')}
      >
        <source
          src={isMobile ? verticalTutorialUrl : '/videos/shlanu-tutorial-90s-domain.mp4'}
          type="video/mp4"
        />
        {t('הדפדפן הזה לא תומך בניגון וידאו.')}
      </video>
    </div>
  );
};

export default TourVideo;
