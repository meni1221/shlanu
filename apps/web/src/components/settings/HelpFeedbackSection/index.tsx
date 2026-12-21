import { IconBook2, IconLifebuoy, IconMail } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import ContactLink from '../../ui/ContactLink';
import { CONTACT_EMAIL, CONTACT_EMAIL_HREF } from '../../../lib/contact';
import { ARTICLES_HREF, HELP_FEEDBACK_TEXT } from './constants';
import './style.scss';

/**
 * Help and feedback, at the top of Settings where a stuck person looks
 * first: one clear button that opens a mail to support, a link to the
 * public articles and tips, and the address written out beside them
 * for anyone who prefers to copy it.
 */
const HelpFeedbackSection = () => (
  <SectionCard
    title={HELP_FEEDBACK_TEXT.title}
    description={HELP_FEEDBACK_TEXT.description}
    icon={IconLifebuoy}
  >
    <div className="help-feedback__actions">
      <a
        href={`${CONTACT_EMAIL_HREF}?subject=${encodeURIComponent(HELP_FEEDBACK_TEXT.emailSubject)}`}
        className="btn-primary"
        aria-label={HELP_FEEDBACK_TEXT.emailAriaLabel(CONTACT_EMAIL)}
      >
        <IconMail className="help-feedback__icon" />
        {HELP_FEEDBACK_TEXT.emailButton}
      </a>
      <a href={ARTICLES_HREF} className="btn-secondary">
        <IconBook2 className="help-feedback__icon" />
        {HELP_FEEDBACK_TEXT.articlesButton}
      </a>
      <ContactLink />
    </div>
  </SectionCard>
);

export default HelpFeedbackSection;
