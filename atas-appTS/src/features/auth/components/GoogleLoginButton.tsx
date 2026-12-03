import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { env } from '@/config/env';
import { loginWithGoogle } from '@/features/auth/api/authApi';
import type { GoogleLoginResponse } from '@/features/auth/types/auth.types';
import { requestGoogleAuthCode } from '@/features/auth/utils/googleOAuth';
import { getApiErrorMessage } from '@/lib/apiClient';

export interface GoogleLoginButtonProps {
  disabled?: boolean;
  onPending?: (message: string) => void;
  onSuccess?: (response: GoogleLoginResponse) => void;
  onError?: (message: string) => void;
}

export function GoogleLoginButton({
  disabled = false,
  onPending,
  onSuccess,
  onError,
}: GoogleLoginButtonProps) {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [standaloneError, setStandaloneError] = useState<string | null>(null);

  const reportError = (message: string) => {
    if (onError) {
      onError(message);
    } else {
      setStandaloneError(message);
    }
  };

  const handleAuthCode = async (code: string): Promise<void> => {
    try {
      setIsLoading(true);
      setStandaloneError(null);
      onPending?.('Signing you in with Google...');

      const response = await loginWithGoogle({ code });

      if (response.success) {
        // TODO: connect to AuthContext (store/refresh authenticated user once AuthContext is migrated)
        onSuccess?.(response);
        navigate('/dashboard');
      } else {
        reportError(response.message || 'Google login failed. Please try again.');
      }
    } catch (error: unknown) {
      reportError(getApiErrorMessage(error, 'Server error. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleClick = async (): Promise<void> => {
    setStandaloneError(null);
    setIsLoading(true);

    try {
      await requestGoogleAuthCode({
        clientId: env.googleClientId,
        onCode: (code) => {
          void handleAuthCode(code);
        },
        onError: (message) => {
          setIsLoading(false);
          reportError(message);
        },
      });
    } catch (error: unknown) {
      setIsLoading(false);
      reportError(
        getApiErrorMessage(error, 'Unable to start Google Sign-In. Please try again.'),
      );
    }
  };

  return (
    <div className="w-full">
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        isLoading={isLoading}
        loadingText="Connecting to Google..."
        onClick={() => {
          void handleClick();
        }}
        className="w-full h-10 gap-3 font-medium"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
        <span>Continue with Google</span>
      </Button>

      {standaloneError && (
        <p role="alert" className="text-xs text-danger mt-2">
          {standaloneError}
        </p>
      )}
    </div>
  );
}
