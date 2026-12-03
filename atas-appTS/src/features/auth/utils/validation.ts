import type {
  AuthFormValues,
  ForgotPasswordFieldErrors,
  LoginFieldErrors,
  RegisterFieldErrors,
} from '@/features/auth/types/auth.types';

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
export const PASSWORD_MIN_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Email is required.';
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return undefined;
}

export function validateUsername(username: string): string | undefined {
  const trimmed = username.trim();
  if (!trimmed) {
    return 'Username is required.';
  }
  if (trimmed.length < USERNAME_MIN_LENGTH) {
    return `Username must be at least ${USERNAME_MIN_LENGTH} characters.`;
  }
  if (trimmed.length > USERNAME_MAX_LENGTH) {
    return `Username must be at most ${USERNAME_MAX_LENGTH} characters.`;
  }
  return undefined;
}

export function validatePassword(
  password: string,
  requireMinLength: boolean,
): string | undefined {
  if (!password) {
    return 'Password is required.';
  }
  if (requireMinLength && password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  return undefined;
}

export function validateLoginForm(
  values: Pick<AuthFormValues, 'email' | 'password'>,
): LoginFieldErrors {
  const errors: LoginFieldErrors = {};

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  const passwordError = validatePassword(values.password, false);
  if (passwordError) errors.password = passwordError;

  return errors;
}

export function validateRegisterForm(values: AuthFormValues): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  const usernameError = validateUsername(values.username);
  if (usernameError) errors.username = usernameError;

  const passwordError = validatePassword(values.password, true);
  if (passwordError) errors.password = passwordError;

  return errors;
}

export function validateForgotPasswordForm(
  values: Pick<AuthFormValues, 'email'>,
): ForgotPasswordFieldErrors {
  const errors: ForgotPasswordFieldErrors = {};

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  return errors;
}

export function hasValidationErrors(
  errors: Record<string, string | undefined>,
): boolean {
  return Object.values(errors).some((message) => Boolean(message));
}
