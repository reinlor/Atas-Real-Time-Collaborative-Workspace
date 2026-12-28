export type AuthFormMode = 'login' | 'register' | 'forgot';

export interface AuthUser {
  _id: string;
  username: string;
  email: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export type LoginResponse = AuthUser | { emailSent: true };

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export type RegisterResponse = AuthUser;

export interface ForgotPasswordRequest {
  email: string;
}

export interface MessageResponse {
  message: string;
}
export type ForgotPasswordResponse = MessageResponse;

export interface GoogleLoginRequest {
  code: string;
}

export type GoogleLoginResponse = AuthUser;

export interface VerifyRequest {
  token: string;
}

export interface NewPasswordRequest {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export interface AuthFormValues {
  email: string;
  password: string;
  username: string;
}

export type AuthFieldName = keyof AuthFormValues;

export type LoginFieldErrors = Partial<Record<'email' | 'password', string>>;
export type RegisterFieldErrors = Partial<Record<'email' | 'username' | 'password', string>>;
export type ForgotPasswordFieldErrors = Partial<Record<'email', string>>;
export type AuthFieldErrors = Partial<Record<AuthFieldName, string>>;

export type AuthFeedbackType = 'success' | 'error' | 'info';

export interface AuthFeedback {
  type: AuthFeedbackType;
  message: string;
}

export interface AuthModalState {
  display: boolean;
  title: string;
  content: string;
}

export interface GoogleCodeResponse {
  code: string;
  scope?: string;
  state?: string;
  error?: string;
  error_description?: string;
  error_uri?: string;
}

export interface GoogleCodeClientError {
  type: 'popup_failed_to_open' | 'popup_closed' | 'unknown';
  message?: string;
}

export interface GoogleCodeClientConfig {
  client_id: string;
  scope: string;
  ux_mode?: 'popup' | 'redirect';
  callback: (response: GoogleCodeResponse) => void;
  error_callback?: (error: GoogleCodeClientError) => void;
}

export interface GoogleCodeClient {
  requestCode: () => void;
}

export interface GoogleAccountsOAuth2 {
  initCodeClient: (config: GoogleCodeClientConfig) => GoogleCodeClient;
}

export interface GoogleGsiNamespace {
  accounts?: {
    oauth2?: GoogleAccountsOAuth2;
  };
}

declare global {
  interface Window {
    google?: GoogleGsiNamespace;
  }
}
