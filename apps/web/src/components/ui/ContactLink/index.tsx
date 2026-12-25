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

/**
 * The tappable support email and phone number shown wherever a person
 * might look for help: the landing footer, under the FAQ, in Settings
 * and on the legal pages. The details themselves live in lib/contact.
 */
const ContactLink = ({ className = '' }: ContactLinkProps) => (
  <span
    className={`inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-1 ${className}`}
  >
    <a
      href={CONTACT_EMAIL_HREF}
      aria-label={t('שליחת דוא״ל אלינו: {0}', [CONTACT_EMAIL])}
      className={linkClassName}
    >
      <IconMail className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span dir="ltr">{CONTACT_EMAIL}</span>
    </a>
    <a
      href={CONTACT_PHONE_HREF}
      aria-label={t('חיוג אלינו: {0}', [CONTACT_PHONE_DISPLAY])}
      className={linkClassName}
    >
      <IconPhone className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span dir="ltr">{CONTACT_PHONE_DISPLAY}</span>
    </a>
  </span>
);

export default ContactLink;
