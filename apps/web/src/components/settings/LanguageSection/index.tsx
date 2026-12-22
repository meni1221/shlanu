import { IconCheck, IconLanguage } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import { LANGUAGE_TEXT } from './constants';
import { useLanguage } from '../../../hooks/useLanguage';
import { LOCALE_LABELS, SUPPORTED_LOCALES } from '../../../lib/locale';
import { t } from '../../../lib/i18n';
import './style.scss';

const LanguageSection = () => {
  const { locale, changeLanguage, isPending, isError } = useLanguage();

  return (
    <SectionCard
      title={t(LANGUAGE_TEXT.title)}
      description={t(LANGUAGE_TEXT.description)}
      icon={IconLanguage}
    >
      <div className="language-section__options" role="group" aria-label={t(LANGUAGE_TEXT.title)}>
        {SUPPORTED_LOCALES.map((option) => {
          const selected = option === locale;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              disabled={isPending}
              onClick={() => void changeLanguage(option)}
              className={`language-section__option${selected ? ' language-section__option--selected' : ''}`}
            >
              {selected && <IconCheck className="language-section__check" aria-hidden="true" />}
              <span lang={option}>{LOCALE_LABELS[option]}</span>
            </button>
          );
        })}
      </div>
      {isError && (
        <p className="language-section__error" role="alert">
          {t(LANGUAGE_TEXT.saveFailed)}
        </p>
      )}
    </SectionCard>
  );
};

export default LanguageSection;
