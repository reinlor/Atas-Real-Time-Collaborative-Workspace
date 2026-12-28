import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@/context/ThemeContext";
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
        <ThemeProvider><VerifyEmailPage /></ThemeProvider>
      </MemoryRouter>,
    );
    expect(
      await screen.findByText("Email verified successfully."),
    ).toBeInTheDocument();
  });
  it("shows missing token error", () => {
    render(
      <MemoryRouter>
        <ThemeProvider><VerifyEmailPage /></ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("missing its token");
  });
  it("works safely in StrictMode", async () => {
    vi.mocked(verifyUser).mockResolvedValue(undefined as never);
    render(
      <React.StrictMode>
        <MemoryRouter initialEntries={["/verify-email?token=abc"]}>
          <ThemeProvider><VerifyEmailPage /></ThemeProvider>
        </MemoryRouter>
      </React.StrictMode>,
    );
    expect(
      await screen.findByText("Email verified successfully."),
    ).toBeInTheDocument();
  });
});
