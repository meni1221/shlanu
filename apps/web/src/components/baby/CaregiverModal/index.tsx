import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Modal from '../../ui/Modal';
import LoadingSpinner from '../../ui/LoadingSpinner';
import { useToast } from '../../../hooks/useToast';
import { api } from '../../../lib/api';
import { errorMessage } from '../../../lib/errorMessage';
import type {
  BabyProfile,
  CaregiverAccessInfo,
  CaregiverInvitationInfo,
} from '../../../lib/types';
import { t } from '../../../lib/i18n';

interface CaregiverModalProps {
  open: boolean;
  profiles: BabyProfile[];
  onClose: () => void;
}

interface FamilyCaregivers {
  accesses: CaregiverAccessInfo[];
  invitations: CaregiverInvitationInfo[];
}

/**
 * Parents invite a caregiver to one baby and can end the access in one
 * tap. The permissions are stated before the link is created, so nobody
 * has to guess what the caregiver will see: the baby routine only.
 */
const CaregiverModal = ({ open, profiles, onClose }: CaregiverModalProps) => {
  const [babyProfileId, setBabyProfileId] = useState('');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const client = useQueryClient();
  const toast = useToast();
  const selectedBaby = babyProfileId || profiles[0]?.id || '';

  const familyQuery = useQuery({
    queryKey: ['caregiver', 'family'],
    queryFn: async () =>
      (await api.get<{ data: FamilyCaregivers }>('/api/v1/caregiver/family')).data,
    enabled: open,
  });

  const invalidate = () =>
    void client.invalidateQueries({ queryKey: ['caregiver', 'family'] });

  const createInvitation = useMutation({
    mutationFn: () =>
      api.post<{ data: { inviteUrl: string } }>('/api/v1/caregiver/invitations', {
        babyProfileId: selectedBaby,
      }),
    onSuccess: (result) => {
      setInviteUrl(result.data.inviteUrl);
      invalidate();
    },
  });

  const revokeAccess = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/caregiver/access/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(t('הגישה בוטלה'));
    },
  });

  const revokeInvitation = useMutation({
    mutationFn: (id: string) => api.del(`/api/v1/caregiver/invitations/${id}`),
    onSuccess: invalidate,
  });

  const copyLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success(t('הקישור הועתק'));
    } catch {
      toast.error(t('לא הצלחנו להעתיק, אפשר להעתיק ידנית'));
    }
  };

  const accesses = familyQuery.data?.accesses ?? [];
  const invitations = familyQuery.data?.invitations ?? [];

  return (
    <Modal open={open} title={t('מטפלת')} onClose={onClose}>
      <div className="space-y-4">
        <ul className="space-y-1 text-sm text-ink-secondary">
          <li>✓ {t('רואה ומוסיפה רק בשגרת התינוק: הזנה, שינה, חיתול והערה')}</li>
          <li>✕ {t('קניות, משימות, תקציב ויומן של המשפחה לא גלויים')}</li>
          <li>✓ {t('ביטול גישה בלחיצה אחת, בכל רגע')}</li>
        </ul>

        {profiles.length > 1 && (
          <div>
            <label htmlFor="caregiver-baby" className="label">
              {t('תינוק/ת')}
            </label>
            <select
              id="caregiver-baby"
              className="input"
              value={selectedBaby}
              onChange={(event) => {
                setBabyProfileId(event.target.value);
                setInviteUrl(null);
              }}
            >
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.displayName}
                </option>
              ))}
            </select>
          </div>
        )}

        {inviteUrl ? (
          <div className="space-y-2">
            <p className="text-sm text-ink-secondary">
              {t('שלחו את הקישור למטפלת. הוא תקף שבוע וחד־פעמי.')}
            </p>
            <div className="flex gap-2">
              <input className="input" dir="ltr" readOnly value={inviteUrl} />
              <button type="button" className="btn-primary btn-sm shrink-0" onClick={copyLink}>
                {t('העתקה')}
              </button>
            </div>
            <a
              className="btn-secondary btn-sm w-full"
              href={`https://wa.me/?text=${encodeURIComponent(inviteUrl)}`}
              target="_blank"
              rel="noreferrer"
            >
              {t('שליחה ב־WhatsApp')}
            </a>
          </div>
        ) : (
          <button
            type="button"
            className="btn-primary w-full"
            disabled={!selectedBaby || createInvitation.isPending}
            onClick={() => createInvitation.mutate()}
          >
            {t('יצירת קישור הזמנה למטפלת')}
          </button>
        )}
        {createInvitation.isError && (
          <p className="text-sm text-error" role="alert">
            {errorMessage(createInvitation.error)}
          </p>
        )}

        {familyQuery.isLoading ? (
          <div className="flex justify-center py-4">
            <LoadingSpinner size="md" />
          </div>
        ) : (
          <>
            {accesses.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">
                  {t('מטפלות עם גישה')}
                </h3>
                <ul className="space-y-2">
                  {accesses.map((access) => (
                    <li
                      key={access.id}
                      className="flex items-center justify-between gap-2 rounded-4 border border-border px-3 py-2"
                    >
                      <span className="min-w-0 text-sm">
                        <span className="font-medium text-ink">{access.caregiverName}</span>
                        <span className="block truncate text-xs text-ink-secondary">
                          {access.babyName} · {access.caregiverEmail}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="btn-ghost btn-sm shrink-0 text-error"
                        disabled={revokeAccess.isPending}
                        onClick={() => revokeAccess.mutate(access.id)}
                      >
                        {t('ביטול גישה')}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {invitations.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">
                  {t('הזמנות ממתינות')}
                </h3>
                <ul className="space-y-2">
                  {invitations.map((invitation) => (
                    <li
                      key={invitation.id}
                      className="flex items-center justify-between gap-2 rounded-4 border border-border px-3 py-2"
                    >
                      <span className="text-sm text-ink-secondary">
                        {invitation.babyName}
                        {invitation.email ? ` · ${invitation.email}` : ''}
                      </span>
                      <button
                        type="button"
                        className="btn-ghost btn-sm shrink-0 text-error"
                        disabled={revokeInvitation.isPending}
                        onClick={() => revokeInvitation.mutate(invitation.id)}
                      >
                        {t('ביטול')}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
};

export default CaregiverModal;
