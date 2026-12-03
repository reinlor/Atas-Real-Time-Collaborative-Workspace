import type { ChangeEventHandler, SubmitEventHandler } from 'react';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import type {
  AuthFormMode,
  AuthFormValues,
  ForgotPasswordFieldErrors,
} from '@/features/auth/types/auth.types';

export interface ForgotFormProps {
  formData: Pick<AuthFormValues, 'email'>;
  errors: ForgotPasswordFieldErrors;
  isActive: boolean;
  isLoading: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  onSwitchForm: (nextForm: AuthFormMode) => void;
}

export function ForgotForm({
  formData,
  errors,
  isActive,
  isLoading,
  onChange,
  onSubmit,
  onSwitchForm,
}: ForgotFormProps) {
  const { email } = formData;

  return (
    <form onSubmit={onSubmit} noValidate>
      <fieldset disabled={!isActive || isLoading}>
        <legend className="sr-only">Reset your password</legend>

        <div className="mb-4">
          <label
            htmlFor="forgot-email"
            className="block text-xs font-medium tracking-wide text-secondary mb-1.5"
          >
            Email
          </label>
          <TextInput
            type="email"
            id="forgot-email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={onChange}
            placeholder="you@example.com"
            hasError={Boolean(errors.email)}
            aria-describedby={errors.email ? 'forgot-email-error' : undefined}
            required
          />
          {errors.email && (
            <p id="forgot-email-error" className="text-xs text-danger mt-1.5">
              {errors.email}
            </p>
          )}
        </div>

        <Button type="submit" isLoading={isLoading} cstyle="w-full">
          Send reset link
        </Button>

        <p className="text-center text-sm text-secondary mt-6">
          Remembered it?{' '}
          <button
            type="button"
            onClick={() => onSwitchForm('login')}
            className="text-brand hover:brightness-110 font-medium cursor-pointer"
          >
            Back to login
          </button>
        </p>
      </fieldset>
    </form>
  );
}
