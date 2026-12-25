import { useState } from 'react';
import { IconBabyBottle, IconPlus, IconX } from '@tabler/icons-react';
import BabyManagerModal from '../../../components/baby/BabyManagerModal';
import { useBabyProfiles } from '../../../hooks/useBabyProfiles';
import { dismissBabyCard, isBabyCardDismissed } from '../../../lib/babyCard';
import { t } from '../../../lib/i18n';

/**
 * The invitation to start baby tracking, shown at home only while the
 * family has no baby at all. Hiding it is remembered on this device, so
 * roommates never see it again; a baby can still be added from the
 * settings whenever one arrives.
 */
const AddBabyCard = () => {
  const [hidden, setHidden] = useState(isBabyCardDismissed);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const { profiles, saveProfile, deleteProfile } = useBabyProfiles();

  if (hidden) return null;

  const hide = () => {
    dismissBabyCard();
    setHidden(true);
  };

  return (
    <div className="card relative md:col-span-2 lg:col-span-2">
      <button
        type="button"
        onClick={hide}
        aria-label={t('הסתרה')}
        title={t('הסתרה')}
        className="absolute end-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-sand hover:text-ink"
      >
        <IconX className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3 pe-8">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-4 bg-sand"
          aria-hidden="true"
        >
          <IconBabyBottle className="h-5 w-5 text-forest-text" />
        </span>
        <div className="min-w-0">
          <h2 className="card-title">{t('יש תינוק בבית?')}</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {t('עקבו אחרי האכלה, שינה וחיתולים — הכול במקום אחד, לכל המשפחה.')}
          </p>
          <button
            type="button"
            className="btn-primary btn-sm mt-3"
            onClick={() => setIsManagerOpen(true)}
          >
            <IconPlus className="h-4 w-4" />
            {t('הוספת תינוק')}
          </button>
        </div>
      </div>

      <BabyManagerModal
        open={isManagerOpen}
        startAdding
        profiles={profiles}
        isSaving={saveProfile.isPending}
        saveError={saveProfile.error}
        isDeleting={deleteProfile.isPending}
        onClose={() => setIsManagerOpen(false)}
        onSave={(values, id) => saveProfile.mutateAsync({ id, values })}
        onDelete={(profile) => deleteProfile.mutate(profile)}
      />
    </div>
  );
};

export default AddBabyCard;
