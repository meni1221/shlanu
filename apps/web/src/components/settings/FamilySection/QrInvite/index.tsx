import { useEffect, useState } from 'react';
import { renderSVG } from 'uqr';
import { IconCopy, IconQrcode, IconRefresh } from '@tabler/icons-react';
import { useCreateQrInvitation } from '../../../../hooks/useFamily';
import { useToast } from '../../../../hooks/useToast';
import { t } from '../../../../lib/i18n';
import { QR_COUNTDOWN_TICK_MS, QR_IMAGE_SIZE } from './constants';
import './style.scss';

/**
 * Scan-to-join invitation: a single-use QR code that expires in 15 minutes.
 * Whoever scans it joins as a member with any email address, so the owner
 * never has to type the partner's address.
 */
const QrInvite = () => {
  const createQr = useCreateQrInvitation();
  const toast = useToast();
  const [inviteUrl, setInviteUrl] = useState('');
  const [qrImage, setQrImage] = useState('');
  const [expiresAt, setExpiresAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const create = async () => {
    const response = await createQr.mutateAsync();
    setInviteUrl(response.data.inviteUrl);
    setExpiresAt(new Date(response.data.expiresAt).getTime());
    const svg = renderSVG(response.data.inviteUrl, { ecc: 'M', border: 1 });
    setQrImage(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
  };

  useEffect(() => {
    if (!expiresAt) return undefined;
    const tick = () => setSecondsLeft(Math.max(0, Math.round((expiresAt - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, QR_COUNTDOWN_TICK_MS);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success(t('הקישור הועתק'));
    } catch {
      toast.error(t('העתקת הקישור נכשלה'));
    }
  };

  if (!inviteUrl) {
    return (
      <div className="mb-3 space-y-2">
        <p className="text-xs text-ink-secondary">
          {t('בן/בת הזוג סורקים את הקוד מהטלפון ומצטרפים מיד, בלי להזין כתובת אימייל.')}
        </p>
        <button
          type="button"
          className="btn-primary btn-sm"
          onClick={() => void create()}
          disabled={createQr.isPending}
        >
          <IconQrcode className="h-4 w-4" />
          {createQr.isPending ? t('יוצר קוד…') : t('יצירת קוד סריקה')}
        </button>
        {createQr.isError && (
          <p className="text-xs text-error" role="alert">
            {t('יצירת הקוד נכשלה')}
          </p>
        )}
      </div>
    );
  }

  const expired = secondsLeft === 0;
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="qr-invite">
      {qrImage && !expired && (
        <img
          className="qr-invite__image"
          src={qrImage}
          width={QR_IMAGE_SIZE}
          height={QR_IMAGE_SIZE}
          alt={t('קוד QR להצטרפות למשפחה')}
        />
      )}
      <p className="qr-invite__note" role="status">
        {expired
          ? t('הקוד פג. צרו קוד חדש.')
          : t('הקוד חד־פעמי ופג בעוד {0}:{1}', [String(minutes), seconds])}
      </p>
      <p className="qr-invite__warning">{t('אל תשלחו צילום מסך של הקוד לאף אחד אחר.')}</p>
      <div className="qr-invite__actions">
        {!expired && (
          <button type="button" className="btn-secondary btn-sm" onClick={() => void copyLink()}>
            <IconCopy className="h-4 w-4" />
            {t('העתקת קישור')}
          </button>
        )}
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => void create()}
          disabled={createQr.isPending}
        >
          <IconRefresh className="h-4 w-4" />
          {t('קוד חדש')}
        </button>
      </div>
    </div>
  );
};

export default QrInvite;
