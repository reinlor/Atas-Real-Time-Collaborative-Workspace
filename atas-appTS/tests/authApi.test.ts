import { describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/apiClient";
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
    const calls: [string, object?][] = [
      [
        "/api/account/login",
        { method: "POST", body: { email: "a", password: "p" } },
      ],
      ["/api/account/register", { method: "POST", body: { email: "a" } }],
      ["/api/account/logout", { method: "POST" }],
      ["/api/account/me", {}],
      ["/api/account/verify", { method: "POST", body: { token: "t" } }],
      ["/api/account/forgotPass", { method: "POST", body: { email: "a" } }],
      [
        "/api/account/newPass",
        { method: "POST", body: { token: "t", password: "p" } },
      ],
      [
        "/api/account/auth/google",
        { method: "POST", body: { credential: "g" } },
      ],
    ];
    await loginUser(calls[0][1]!.body as never);
    await registerUser(calls[1][1]!.body as never);
    await logoutUser();
    await getCurrentUser();
    await verifyUser(calls[4][1]!.body as never);
    await requestPasswordReset(calls[5][1]!.body as never);
    await setNewPassword(calls[6][1]!.body as never);
    await loginWithGoogle(calls[7][1]!.body as never);
    expect(
      vi
        .mocked(apiRequest)
        .mock.calls.map(([path, options]) => [path, options]),
    ).toEqual(calls);
  });
});
