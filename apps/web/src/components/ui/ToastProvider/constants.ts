import type { ToastVariant } from '../Toast/context';

/** How long each kind of message stays before it fades out on its own. */
export const DEFAULT_DURATIONS: Record<ToastVariant, number> = {
  success: 4000,
  info: 4000,
  warning: 6000,
  error: 8000,
};

/** Old messages make way for new ones, so the stack never grows forever. */
export const MAX_VISIBLE = 3;
