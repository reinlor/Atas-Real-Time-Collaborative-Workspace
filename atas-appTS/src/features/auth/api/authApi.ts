import { apiRequest } from '@/lib/apiClient';
import type {
  AuthUser,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  GoogleLoginRequest,
  GoogleLoginResponse,
  LoginRequest,
  LoginResponse,
  MessageResponse,
  NewPasswordRequest,
  RegisterRequest,
  RegisterResponse,
  VerifyRequest,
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

export function logoutUser(): Promise<MessageResponse> {
  return apiRequest<MessageResponse>(`${ACCOUNT_API_PREFIX}/logout`, { method: 'POST' });
}

export function getCurrentUser(signal?: AbortSignal): Promise<AuthUser> {
  return apiRequest<AuthUser>(`${ACCOUNT_API_PREFIX}/me`, { signal });
}

export function verifyUser(payload: VerifyRequest): Promise<AuthUser> {
  return apiRequest<AuthUser, VerifyRequest>(`${ACCOUNT_API_PREFIX}/verify`, {
    method: 'POST',
    body: payload,
  });
}

export function requestPasswordReset(
  payload: ForgotPasswordRequest,
): Promise<ForgotPasswordResponse> {
  return apiRequest<ForgotPasswordResponse, ForgotPasswordRequest>(
    `${ACCOUNT_API_PREFIX}/forgotPass`,
    { method: 'POST', body: payload },
  );
}

export function setNewPassword(payload: NewPasswordRequest): Promise<MessageResponse> {
  return apiRequest<MessageResponse, NewPasswordRequest>(`${ACCOUNT_API_PREFIX}/newPass`, {
    method: 'POST',
    body: payload,
  });
}

export function loginWithGoogle(
  payload: GoogleLoginRequest,
): Promise<GoogleLoginResponse> {
  return apiRequest<GoogleLoginResponse, GoogleLoginRequest>(
    `${ACCOUNT_API_PREFIX}/auth/google`,
    { method: 'POST', body: payload },
  );
}
