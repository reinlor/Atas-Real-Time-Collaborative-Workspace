export { AuthLayout, type AuthLayoutProps } from '@/features/auth/components/AuthLayout';
export { ForgotForm, type ForgotFormProps } from '@/features/auth/components/ForgotForm';
export {
  GoogleLoginButton,
  type GoogleLoginButtonProps,
} from '@/features/auth/components/GoogleLoginButton';
export { LoginForm, type LoginFormProps } from '@/features/auth/components/LoginForm';
export { LoginPage } from '@/features/auth/components/LoginPage';
export {
  RegisterForm,
  type RegisterFormProps,
} from '@/features/auth/components/RegisterForm';

export {
  loginUser,
  loginWithGoogle,
  registerUser,
  requestPasswordReset,
} from '@/features/auth/api/authApi';

export {
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  hasValidationErrors,
  normalizeEmail,
  validateEmail,
  validateForgotPasswordForm,
  validateLoginForm,
  validatePassword,
  validateRegisterForm,
  validateUsername,
} from '@/features/auth/utils/validation';

export type {
  AuthFeedback,
  AuthFeedbackType,
  AuthFieldErrors,
  AuthFieldName,
  AuthFormMode,
  AuthFormValues,
  AuthModalState,
  AuthUser,
  ForgotPasswordFieldErrors,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  GoogleLoginRequest,
  GoogleLoginResponse,
  LoginFieldErrors,
  LoginRequest,
  LoginResponse,
  RegisterFieldErrors,
  RegisterRequest,
  RegisterResponse,
} from '@/features/auth/types/auth.types';
