import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { VerifyEmailPage } from "@/features/auth/pages/VerifyEmailPage";
import { verifyUser } from "@/features/auth/api/authApi";
vi.mock("@/features/auth/api/authApi", () => ({
  verifyUser: vi.fn(),
  setNewPassword: vi.fn(),
}));
describe("VerifyEmailPage", () => {
  it("shows success for valid token", async () => {
    vi.mocked(verifyUser).mockResolvedValueOnce(undefined as never);
    render(
      <MemoryRouter initialEntries={["/verify-email?token=abc"]}>
        <VerifyEmailPage />
      </MemoryRouter>,
    );
    expect(
      await screen.findByText("Email verified successfully."),
    ).toBeInTheDocument();
  });
  it("shows missing token error", () => {
    render(
      <MemoryRouter>
        <VerifyEmailPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("missing its token");
  });
  it("works safely in StrictMode", async () => {
    vi.mocked(verifyUser).mockResolvedValue(undefined as never);
    render(
      <React.StrictMode>
        <MemoryRouter initialEntries={["/verify-email?token=abc"]}>
          <VerifyEmailPage />
        </MemoryRouter>
      </React.StrictMode>,
    );
    expect(
      await screen.findByText("Email verified successfully."),
    ).toBeInTheDocument();
  });
});
