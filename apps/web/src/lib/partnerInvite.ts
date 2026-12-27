const STORAGE_KEY = 'shlanu:partner-invite-pending';

const storage = (): Storage | null => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

export const markPartnerInvitePending = (): void => {
  try {
    storage()?.setItem(STORAGE_KEY, '1');
  } catch {
    return;
  }
};

export const hasPartnerInvitePending = (): boolean => {
  try {
    return storage()?.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

export const clearPartnerInvitePending = (): void => {
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
};
