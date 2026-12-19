import { useState } from 'react';
import { IconBabyBottle, IconPlus, IconUsers } from '@tabler/icons-react';
import SectionCard from '../SectionCard';
import BabyManagerModal from '../../baby/BabyManagerModal';
import { useBabyProfiles } from '../../../hooks/useBabyProfiles';
import { t } from '../../../lib/i18n';

/**
 * Adding a baby from the settings — the way back for whoever hid the home
 * card, and the place to manage the babies without opening the routine.
 */
const BabySection = () => {
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [startAdding, setStartAdding] = useState(false);
  const { profiles, profilesKnown, saveProfile, deleteProfile } = useBabyProfiles();

  const open = (adding: boolean) => {
    setStartAdding(adding);
    setIsManagerOpen(true);
  };

  return (
    <SectionCard
      title={t('שגרת התינוק')}
      description={
        profilesKnown && profiles.length === 0
          ? t('עקבו אחרי האכלה, שינה וחיתולים — הכול במקום אחד, לכל המשפחה.')
          : t('התינוקות של המשפחה והמעקב אחריהם')
      }
      icon={IconBabyBottle}
    >
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary btn-sm" onClick={() => open(true)}>
          <IconPlus className="h-4 w-4" />
          {t('הוספת תינוק')}
        </button>
        {profiles.length > 0 && (
          <button type="button" className="btn-secondary btn-sm" onClick={() => open(false)}>
            <IconUsers className="h-4 w-4" />
            {t('התינוקות שלי')}
          </button>
        )}
      </div>

      <BabyManagerModal
        open={isManagerOpen}
        startAdding={startAdding}
        profiles={profiles}
        isSaving={saveProfile.isPending}
        saveError={saveProfile.error}
        isDeleting={deleteProfile.isPending}
        onClose={() => setIsManagerOpen(false)}
        onSave={(values, id) => saveProfile.mutateAsync({ id, values })}
        onDelete={(profile) => deleteProfile.mutate(profile)}
      />
    </SectionCard>
  );
};

export default BabySection;
