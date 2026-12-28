import {
  useState,
  type ChangeEventHandler,
  type SubmitEventHandler,
} from 'react';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { GoogleLoginButton } from '@/features/auth/components/GoogleLoginButton';
import type {
  AuthFormMode,
  AuthFormValues,
  GoogleLoginResponse,
  LoginFieldErrors,
} from '@/features/auth/types/auth.types';

export interface LoginFormProps {
  formData: Pick<AuthFormValues, 'email' | 'password'>;
  errors: LoginFieldErrors;
  isActive: boolean;
  isLoading: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  onSwitchForm: (nextForm: AuthFormMode) => void;
  onGooglePending?: (message: string) => void;
  onGoogleSuccess?: (response: GoogleLoginResponse) => void;
  onGoogleError?: (message: string) => void;
}

export function LoginForm({
  formData,
  errors,
  isActive,
  isLoading,
  onChange,
  onSubmit,
  onSwitchForm,
  onGooglePending,
  onGoogleSuccess,
  onGoogleError,
}: LoginFormProps) {
  const [showPass, setShowPass] = useState<boolean>(false);
  const { email, password } = formData;

  return (
    <form onSubmit={onSubmit} noValidate>
      <fieldset disabled={!isActive || isLoading}>
        <legend className="sr-only">Sign in to your account</legend>

        <div className="mx-auto w-full">
          <GoogleLoginButton
            disabled={!isActive || isLoading}
            onPending={onGooglePending}
            onSuccess={onGoogleSuccess}
            onError={onGoogleError}
          />
        </div>

        <div className="flex items-center gap-3 my-6">
          <div className="h-px flex-1 bg-divider" />
          <span className="text-[11px] uppercase tracking-widest text-accent-color">
            or
          </span>
          <div className="h-px flex-1 bg-divider" />
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium tracking-wide text-secondary mb-1.5"
            >
              Email
            </label>
            <TextInput
              type="email"
              id="login-email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={onChange}
              placeholder="you@example.com"
              hasError={Boolean(errors.email)}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              required
            />
            {errors.email && (
              <p id="login-email-error" className="text-xs text-danger mt-1.5">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="login-password"
                className="text-xs font-medium tracking-wide text-secondary"
              >
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPass((prev) => !prev)}
                aria-pressed={showPass}
                className="text-xs text-accent-color hover:text-primary transition-colors cursor-pointer"
              >
                {showPass ? 'Hide' : 'Show'}
              </button>
            </div>
            <TextInput
              isPassword={!showPass}
              id="login-password"
              name="password"
              autoComplete="current-password"
              value={password}
              placeholder="Enter Password"
              onChange={onChange}
              hasError={Boolean(errors.password)}
              aria-describedby={
                errors.password ? 'login-password-error' : undefined
              }
              required
            />
            {errors.password && (
              <p
                id="login-password-error"
                className="text-xs text-danger mt-1.5"
              >
                {errors.password}
              </p>
            )}
          </div>

          <div className="flex justify-end -mt-1">
            <button
              type="button"
              onClick={() => onSwitchForm('forgot')}
              className="text-xs text-accent-color hover:text-brand transition-colors cursor-pointer"
            >
              Forgot password?
            </button>
          </div>

          <Button type="submit" isLoading={isLoading} cstyle="w-full">
            Log In
          </Button>
        </div>

        <p className="text-center text-sm text-secondary mt-6">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={() => onSwitchForm('register')}
            className="text-brand hover:brightness-110 font-medium cursor-pointer"
          >
            Register
          </button>
        </p>
      </fieldset>
    </form>
  );
}
