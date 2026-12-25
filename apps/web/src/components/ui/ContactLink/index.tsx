import { IconMail, IconPhone } from '@tabler/icons-react';
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_HREF,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_HREF,
} from '../../../lib/contact';
import { t } from '../../../lib/i18n';

interface ContactLinkProps {
  className?: string;
}

const linkClassName =
  'inline-flex items-center gap-1.5 font-medium text-forest-text hover:underline';

const ContactLink = ({ className = '' }: ContactLinkProps) => (
  <span
    className={`inline-flex flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-4 sm:gap-y-1 ${className}`}
  >
    <a
      href={CONTACT_EMAIL_HREF}
      aria-label={t('שליחת דוא״ל אלינו: {0}', [CONTACT_EMAIL])}
      className={`${linkClassName} py-1`}
    >
      <IconMail className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span dir="ltr">{CONTACT_EMAIL}</span>
    </a>
    <a
      href={CONTACT_PHONE_HREF}
      aria-label={t('חיוג אלינו: {0}', [CONTACT_PHONE_DISPLAY])}
      className={`${linkClassName} py-1`}
    >
      <IconPhone className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span dir="ltr">{CONTACT_PHONE_DISPLAY}</span>
    </a>
  </span>
);

export default ContactLink;
