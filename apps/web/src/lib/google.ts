/**
 * Google Identity Services, loaded on demand.
 *
 * The script is ~90 KB and only the login and register screens need it, so it
 * is fetched when the button mounts instead of sitting in the main bundle.
 */

export interface GoogleCredentialResponse {
  /** The signed JWT the API verifies; it is not a password. */
  credential: string;
}

export interface GoogleButtonOptions {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  logo_alignment?: 'left' | 'center';
  width?: number;
  locale?: string;
}

interface GoogleAccountsId {
  initialize: (options: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
  }) => void;
  renderButton: (parent: HTMLElement, options: GoogleButtonOptions) => void;
}

export interface GoogleCodeResponse {
  /** One-time authorization code the API exchanges for tokens. */
  code: string;
  scope: string;
}

interface GoogleCodeClient {
  requestCode: () => void;
}

interface GoogleAccountsOAuth2 {
  initCodeClient: (options: {
    client_id: string;
    scope: string;
    ux_mode: 'popup';
    include_granted_scopes?: boolean;
    callback: (response: GoogleCodeResponse) => void;
    error_callback?: (error: { type: string }) => void;
  }) => GoogleCodeClient;
}

declare global {
  interface Window {
    google?: {
      accounts: { id: GoogleAccountsId; oauth2: GoogleAccountsOAuth2 };
    };
  }
}

const SCRIPT_ID = 'google-identity-services';
const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let pending: Promise<void> | null = null;

export const loadGoogleIdentity = (): Promise<void> => {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (pending) {
    return pending;
  }

  pending = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Google script failed')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google script failed'));
    document.head.appendChild(script);
  });

  return pending;
};
