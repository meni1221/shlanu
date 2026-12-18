import { IconPhone } from '@tabler/icons-react';
import { CONTACT_PHONE_DISPLAY, CONTACT_PHONE_HREF } from '../../../lib/contact';
import { t } from '../../../lib/i18n';

interface ContactLinkProps {
  className?: string;
}

/**
 * The tappable phone number shown wherever a person might look for help:
 * the landing footer, under the FAQ, in Settings and on the legal pages.
 * The number itself lives in lib/contact, next to why it is a phone for now.
 */
const ContactLink = ({ className = '' }: ContactLinkProps) => (
  <a
    href={CONTACT_PHONE_HREF}
    aria-label={t('חיוג אלינו: {0}', [CONTACT_PHONE_DISPLAY])}
    className={`inline-flex items-center gap-1.5 font-medium text-forest hover:underline ${className}`}
  >
    <IconPhone className="h-4 w-4 shrink-0" aria-hidden="true" />
    <span dir="ltr">{CONTACT_PHONE_DISPLAY}</span>
  </a>
);

export default ContactLink;
