import {
  useState,
  type ChangeEventHandler,
  type SubmitEventHandler,
} from 'react';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import type {
  AuthFormMode,
  AuthFormValues,
  RegisterFieldErrors,
} from '@/features/auth/types/auth.types';

export interface RegisterFormProps {
  formData: AuthFormValues;
  errors: RegisterFieldErrors;
  isActive: boolean;
  isLoading: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  onSwitchForm: (nextForm: AuthFormMode) => void;
}

export function RegisterForm({
  formData,
  errors,
  isActive,
  isLoading,
  onChange,
  onSubmit,
  onSwitchForm,
}: RegisterFormProps) {
  const [showPass, setShowPass] = useState<boolean>(false);
  const { email, password, username } = formData;

  return (
    <form onSubmit={onSubmit} noValidate>
      <fieldset disabled={!isActive || isLoading}>
        <legend className="sr-only">Create your account</legend>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-medium tracking-wide text-secondary mb-1.5"
            >
              Email
            </label>
            <TextInput
              type="email"
              id="register-email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              onChange={onChange}
              value={email}
              hasError={Boolean(errors.email)}
              aria-describedby={
                errors.email ? 'register-email-error' : undefined
              }
              required
            />
            {errors.email && (
              <p
                id="register-email-error"
                className="text-xs text-danger mt-1.5"
              >
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-username"
              className="block text-xs font-medium tracking-wide text-secondary mb-1.5"
            >
              Username
            </label>
            <TextInput
              type="text"
              id="register-username"
              name="username"
              autoComplete="username"
              placeholder="jane_doe"
              onChange={onChange}
              value={username}
              hasError={Boolean(errors.username)}
              aria-describedby={
                errors.username ? 'register-username-error' : undefined
              }
              required
            />
            {errors.username && (
              <p
                id="register-username-error"
                className="text-xs text-danger mt-1.5"
              >
                {errors.username}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="register-password"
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
              id="register-password"
              name="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              onChange={onChange}
              value={password}
              hasError={Boolean(errors.password)}
              aria-describedby={
                errors.password ? 'register-password-error' : undefined
              }
              required
            />
            {errors.password && (
              <p
                id="register-password-error"
                className="text-xs text-danger mt-1.5"
              >
                {errors.password}
              </p>
            )}
          </div>

          <Button type="submit" isLoading={isLoading} cstyle="w-full">
            Create account
          </Button>
        </div>

        <p className="text-center text-sm text-secondary mt-6">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onSwitchForm('login')}
            className="text-brand hover:brightness-110 font-medium cursor-pointer"
          >
            Log in
          </button>
        </p>
      </fieldset>
    </form>
  );
}
