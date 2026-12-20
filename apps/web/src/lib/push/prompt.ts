const PROMPT_DISMISSED_KEY = 'shlanu:push-prompt-dismissed';

/**
 * The post-login notifications offer is shown once per device: a person who
 * said "not now" can still turn notifications on in Settings, and is not
 * asked again on every sign-in.
 */
export const hasDismissedPushPrompt = (): boolean => {
  try {
    return window.localStorage.getItem(PROMPT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
};

export const rememberPushPromptDismissed = (): void => {
  try {
    window.localStorage.setItem(PROMPT_DISMISSED_KEY, '1');
  } catch {
    // Storage blocked: the offer simply appears again next sign-in.
  }
};
