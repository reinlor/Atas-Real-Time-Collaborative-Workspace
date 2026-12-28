import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@/context/ThemeContext";
import { ResetPasswordPage } from "@/features/auth/pages/ResetPasswordPage";
import { setNewPassword } from "@/features/auth/api/authApi";
vi.mock("@/features/auth/api/authApi", () => ({
  verifyUser: vi.fn(),
  setNewPassword: vi.fn(),
}));
describe("ResetPasswordPage", () => {
  it("validates mismatched passwords", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/?token=t"]}>
        <ThemeProvider><ResetPasswordPage /></ThemeProvider>
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText("New password"), "password1");
    await user.type(screen.getByLabelText("Confirm password"), "password2");
    expect(screen.getByText("Passwords don't match.")).toBeInTheDocument();
  });
  it("submits valid password", async () => {
    const user = userEvent.setup();
    vi.mocked(setNewPassword).mockResolvedValueOnce(undefined as never);
    render(
      <MemoryRouter initialEntries={["/?token=t"]}>
        <ThemeProvider><ResetPasswordPage /></ThemeProvider>
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText("New password"), "password1");
    await user.type(screen.getByLabelText("Confirm password"), "password1");
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(
      await screen.findByText("Password reset successfully."),
    ).toBeInTheDocument();
    expect(setNewPassword).toHaveBeenCalledWith({
      token: "t",
      newPassword: "password1",
      confirmPassword: "password1",
    });
  });
  it("displays API errors", async () => {
    const user = userEvent.setup();
    vi.mocked(setNewPassword).mockRejectedValueOnce(new Error("Rejected"));
    render(
      <MemoryRouter initialEntries={["/?token=t"]}>
        <ThemeProvider><ResetPasswordPage /></ThemeProvider>
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText("New password"), "password1");
    await user.type(screen.getByLabelText("Confirm password"), "password1");
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Rejected");
  });
});
