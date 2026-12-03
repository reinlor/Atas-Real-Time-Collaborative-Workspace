import { apiRequest } from '@/lib/apiClient';
import type {
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  GoogleLoginRequest,
  GoogleLoginResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from '@/features/auth/types/auth.types';

const ACCOUNT_API_PREFIX = '/api/account';

export function loginUser(payload: LoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse, LoginRequest>(`${ACCOUNT_API_PREFIX}/login`, {
    method: 'POST',
    body: payload,
  });
}

export function registerUser(payload: RegisterRequest): Promise<RegisterResponse> {
  return apiRequest<RegisterResponse, RegisterRequest>(`${ACCOUNT_API_PREFIX}/register`, {
    method: 'POST',
    body: payload,
  });
}

export function requestPasswordReset(
  payload: ForgotPasswordRequest,
): Promise<ForgotPasswordResponse> {
  return apiRequest<ForgotPasswordResponse, ForgotPasswordRequest>(
    `${ACCOUNT_API_PREFIX}/forgotPass`,
    {
      method: 'POST',
      body: payload,
    },
  );
}

export function loginWithGoogle(
  payload: GoogleLoginRequest,
): Promise<GoogleLoginResponse> {
  return apiRequest<GoogleLoginResponse, GoogleLoginRequest>(
    `${ACCOUNT_API_PREFIX}/auth/google`,
    {
      method: 'POST',
      body: payload,
    },
  );
}
