import Modal from '../../../../components/ui/Modal';
import { t } from '../../../../lib/i18n';
import { TEXT } from '../constants';
import './style.scss';

interface LocationPermissionModalProps {
  mode: 'ask' | 'blocked' | null;
  checking: boolean;
  onAllow: () => void;
  onRetry: () => void;
  onClose: () => void;
}

const LocationPermissionModal = ({ mode, checking, onAllow, onRetry, onClose }: LocationPermissionModalProps) => (
  <Modal
    open={mode !== null}
    title={t(mode === 'blocked' ? TEXT.permissionBlockedTitle : TEXT.permissionTitle)}
    onClose={onClose}
    footer={
      <>
        <button
          type="button"
          className="btn-primary btn-sm"
          disabled={checking}
          aria-busy={checking}
          onClick={mode === 'blocked' ? onRetry : onAllow}
        >
          {checking ? t(TEXT.checkingPermission) : t(mode === 'blocked' ? TEXT.permissionRetry : TEXT.permissionAllow)}
        </button>
        <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
          {t('ביטול')}
        </button>
      </>
    }
  >
    <p className="location-permission-body">
      {t(mode === 'blocked' ? TEXT.permissionBlockedBody : TEXT.permissionBody)}
    </p>
  </Modal>
);

export default LocationPermissionModal;
