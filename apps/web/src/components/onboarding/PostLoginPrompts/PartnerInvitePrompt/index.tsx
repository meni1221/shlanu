import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { renderSVG } from 'uqr';
import { IconBrandWhatsapp, IconCopy, IconX } from '@tabler/icons-react';
import { useCreateQrInvitation } from '../../../../hooks/useFamily';
import { useScrollLock } from '../../../../hooks/useScrollLock';
import { useToast } from '../../../../hooks/useToast';
import { PARTNER_INVITE_QR_SIZE, PARTNER_INVITE_TEXT } from './constants';
import './style.scss';

interface PartnerInvitePromptProps {
  onDone: () => void;
}

const PartnerInvitePrompt = ({ onDone }: PartnerInvitePromptProps) => {
  const createQr = useCreateQrInvitation();
  const toast = useToast();
  const [inviteUrl, setInviteUrl] = useState('');
  const [qrImage, setQrImage] = useState('');
  const startedRef = useRef(false);

  useScrollLock(true);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void (async () => {
      try {
        const response = await createQr.mutateAsync();
        setInviteUrl(response.data.inviteUrl);
        const svg = renderSVG(response.data.inviteUrl, { ecc: 'M', border: 1 });
        setQrImage(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
      } catch {
        return;
      }
    })();
  }, [createQr]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success(PARTNER_INVITE_TEXT.copied);
    } catch {
      toast.error(PARTNER_INVITE_TEXT.copyFailed);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${PARTNER_INVITE_TEXT.shareText} ${inviteUrl}`,
  )}`;

  return createPortal(
    <div
      className="partner-invite"
      role="dialog"
      aria-modal="true"
      aria-label={PARTNER_INVITE_TEXT.title}
    >
      <div className="partner-invite__card">
        <button
          type="button"
          className="partner-invite__close"
          onClick={onDone}
          aria-label={PARTNER_INVITE_TEXT.close}
        >
          <IconX className="partner-invite__button-icon" />
        </button>
        <h2 className="partner-invite__title">{PARTNER_INVITE_TEXT.title}</h2>
        <p className="partner-invite__body">{PARTNER_INVITE_TEXT.body}</p>
        <div className="partner-invite__chips">
          {PARTNER_INVITE_TEXT.chips.map((chip) => (
            <span key={chip} className="partner-invite__chip">
              {chip}
            </span>
          ))}
        </div>
        {qrImage ? (
          <>
            <img
              className="partner-invite__qr"
              src={qrImage}
              width={PARTNER_INVITE_QR_SIZE}
              height={PARTNER_INVITE_QR_SIZE}
              alt={PARTNER_INVITE_TEXT.qrAlt}
            />
            <p className="partner-invite__scan">{PARTNER_INVITE_TEXT.scan}</p>
            <div className="partner-invite__link-row">
              <span className="partner-invite__link" dir="ltr">
                {inviteUrl}
              </span>
              <button type="button" className="btn-secondary btn-sm" onClick={() => void copyLink()}>
                <IconCopy className="partner-invite__button-icon" />
                {PARTNER_INVITE_TEXT.copy}
              </button>
            </div>
          </>
        ) : (
          <p className="partner-invite__scan" role="status">
            {createQr.isError ? PARTNER_INVITE_TEXT.failed : PARTNER_INVITE_TEXT.creating}
          </p>
        )}
        <div className="partner-invite__actions">
          {inviteUrl && (
            <a
              className="btn-primary"
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              onClick={onDone}
            >
              <IconBrandWhatsapp className="partner-invite__button-icon" />
              {PARTNER_INVITE_TEXT.whatsapp}
            </a>
          )}
          <button type="button" className="btn-ghost" onClick={onDone}>
            {PARTNER_INVITE_TEXT.later}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default PartnerInvitePrompt;
