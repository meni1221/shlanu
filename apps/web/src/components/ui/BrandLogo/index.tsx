import { Link } from 'react-router-dom';
import { t } from '../../../lib/i18n';

const LOGO_SIZES = {
  sm: { image: 'h-8 w-8', text: 'text-lg' },
  md: { image: 'h-10 w-10', text: 'text-xl' },
  // The app header uses `lg`, at one size on every screen width: growing
  // at `md` made the header look shrunken on phones next to wider screens.
  // px sizes, so the accessibility font setting cannot resize the header.
  lg: { image: 'h-[52px] w-[52px]', text: 'text-[28px] leading-none' },
} as const;

interface BrandLogoProps {
  /** When provided the mark becomes a link (usually pointing home). */
  to?: string;
  size?: keyof typeof LOGO_SIZES;
  className?: string;
}

/**
 * The brand mark + wordmark.
 * The image is decorative (alt="") because the wordmark already carries the
 * accessible name, avoiding a duplicated announcement in screen readers.
 */
const BrandLogo = ({ to, size = 'sm', className = '' }: BrandLogoProps) => {
  const styles = LOGO_SIZES[size];

  const content = (
    <>
      <img
        src="/logo.png"
        alt=""
        aria-hidden="true"
        className={`${styles.image} shrink-0 rounded-4`}
      />
      <span className={`${styles.text} font-bold text-ink`}>{t('שלנו')}</span>
    </>
  );

  const classes = `inline-flex items-center gap-2 ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={classes} aria-label={t('שלנו — לדף הבית')}>
        {content}
      </Link>
    );
  }

  return <span className={classes}>{content}</span>;
};

export default BrandLogo;
