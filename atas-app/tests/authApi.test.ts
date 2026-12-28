import { describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/apiClient";
import type {
  ApiRequestOptions,
} from "@/lib/apiClient";
import type {
  ForgotPasswordRequest,
  GoogleLoginRequest,
  LoginRequest,
  NewPasswordRequest,
  RegisterRequest,
  VerifyRequest,
} from "@/features/auth/types/auth.types";
import {
  getCurrentUser,
  loginUser,
  loginWithGoogle,
  logoutUser,
  registerUser,
  requestPasswordReset,
  setNewPassword,
  verifyUser,
} from "@/features/auth/api/authApi";

vi.mock("@/lib/apiClient", () => ({
  apiRequest: vi.fn().mockResolvedValue({}),
}));

describe("auth API helpers", () => {
  it("uses expected paths, methods, and payloads", async () => {
    const loginPayload: LoginRequest = { email: "a", password: "p" };
    const registerPayload: RegisterRequest = { username: "a", email: "a", password: "p" };
    const verifyPayload: VerifyRequest = { token: "t" };
    const resetPayload: ForgotPasswordRequest = { email: "a" };
    const newPasswordPayload: NewPasswordRequest = {
      token: "t",
      newPassword: "p",
      confirmPassword: "p",
    };
    const googlePayload: GoogleLoginRequest = { code: "g" };
    type ExpectedCall = [string, ApiRequestOptions<unknown>?];
    const calls: ExpectedCall[] = [
      ["/api/account/login", { method: "POST", body: loginPayload }],
      ["/api/account/register", { method: "POST", body: registerPayload }],
      ["/api/account/logout", { method: "POST" }],
      ["/api/account/me", {}],
      ["/api/account/verify", { method: "POST", body: verifyPayload }],
      ["/api/account/forgotPass", { method: "POST", body: resetPayload }],
      ["/api/account/newPass", { method: "POST", body: newPasswordPayload }],
      ["/api/account/auth/google", { method: "POST", body: googlePayload }],
    ];
    await loginUser(loginPayload);
    await registerUser(registerPayload);
    await logoutUser();
    await getCurrentUser();
    await verifyUser(verifyPayload);
    await requestPasswordReset(resetPayload);
    await setNewPassword(newPasswordPayload);
    await loginWithGoogle(googlePayload);
    expect(
      vi
        .mocked(apiRequest)
        .mock.calls.map(([path, options]) => [path, options]),
    ).toEqual(calls);
  });
});
