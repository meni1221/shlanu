import { IconLifebuoy, IconMail } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import ContactLink from '../../ui/ContactLink';
import { CONTACT_EMAIL, CONTACT_EMAIL_HREF } from '../../../lib/contact';
import { t } from '../../../lib/i18n';

/**
 * Help and feedback, at the top of Settings where a stuck person looks
 * first: one clear button that opens a mail to support, with the address
 * and phone written out beside it for anyone who prefers to copy them.
 */
const HelpFeedbackSection = () => (
  <SectionCard
    title={t('עזרה ופידבק')}
    description={t('משהו לא עובד, חסר לכם משהו, או סתם יש רעיון? כתבו לנו — אנחנו קוראים הכול.')}
    icon={IconLifebuoy}
  >
    <div className="flex flex-col items-start gap-3">
      <a
        href={`${CONTACT_EMAIL_HREF}?subject=${encodeURIComponent(t('עזרה ופידבק — שלנו'))}`}
        className="btn-primary"
        aria-label={t('שליחת דוא״ל אלינו: {0}', [CONTACT_EMAIL])}
      >
        <IconMail className="h-4 w-4" />
        {t('שליחת מייל לתמיכה')}
      </a>
      <ContactLink />
    </div>
  </SectionCard>
);

export default HelpFeedbackSection;
