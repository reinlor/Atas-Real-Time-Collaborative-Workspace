import type {
  GoogleCodeClientError,
  GoogleCodeResponse,
} from '@/features/auth/types/auth.types';

const GOOGLE_GSI_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

let gsiScriptLoadPromise: Promise<void> | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In requires a browser environment.'));
  }

  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  if (gsiScriptLoadPromise) {
    return gsiScriptLoadPromise;
  }

  gsiScriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_GSI_SCRIPT_URL}"]`,
    );

    const handleLoad = () => {
      if (window.google?.accounts?.oauth2) {
        resolve();
      } else {
        gsiScriptLoadPromise = null;
        reject(new Error('Google Identity Services failed to initialize.'));
      }
    };

    const handleError = () => {
      gsiScriptLoadPromise = null;
      reject(new Error('Failed to load Google Sign-In script.'));
    };

    if (existingScript) {
      existingScript.addEventListener('load', handleLoad, { once: true });
      existingScript.addEventListener('error', handleError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_GSI_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    document.head.appendChild(script);
  });

  return gsiScriptLoadPromise;
}

export interface RequestGoogleAuthCodeOptions {
  clientId: string;
  onCode: (code: string) => void | Promise<void>;
  onError: (message: string) => void;
}

function formatGoogleClientError(error: GoogleCodeClientError): string {
  switch (error.type) {
    case 'popup_closed':
      return 'Google Sign-In was cancelled before completion.';
    case 'popup_failed_to_open':
      return 'Google Sign-In popup was blocked by your browser.';
    default:
      return error.message || 'Google Sign-In could not be completed.';
  }
}

export async function requestGoogleAuthCode({
  clientId,
  onCode,
  onError,
}: RequestGoogleAuthCodeOptions): Promise<void> {
  if (!clientId) {
    onError('Google Sign-In is not configured (missing VITE_GOOGLE_CLIENT_ID).');
    return;
  }

  await loadGoogleIdentityScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    onError('Google Sign-In is currently unavailable.');
    return;
  }

  const client = oauth2.initCodeClient({
    client_id: clientId,
    scope: 'openid email profile',
    ux_mode: 'popup',
    callback: (response: GoogleCodeResponse) => {
      if (response.error || !response.code) {
        onError(
          response.error_description ||
            response.error ||
            'Google Sign-In did not return an authorization code.',
        );
        return;
      }

      void onCode(response.code);
    },
    error_callback: (error: GoogleCodeClientError) => {
      onError(formatGoogleClientError(error));
    },
  });

  client.requestCode();
}
