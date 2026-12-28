import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/features/auth/context/AuthContext";
import type { AuthUser } from "@/features/auth/types/auth.types";

vi.mock("@/features/auth/api/authApi", () => ({
  getCurrentUser: vi.fn(),
  logoutUser: vi.fn(),
}));
import { getCurrentUser, logoutUser } from "@/features/auth/api/authApi";

const user: AuthUser = { _id: "1", username: "a", email: "a@b.com" };
function Probe({
  onValue,
}: {
  onValue?: (value: ReturnType<typeof useAuth>) => void;
}) {
  const auth = useAuth();
  onValue?.(auth);
  return (
    <div>
      {auth.user?.email ?? "signed out"}:{String(auth.isLoading)}
      <button onClick={() => auth.login(user)}>login</button>
      <button onClick={() => void auth.logout()}>logout</button>
    </div>
  );
}
describe("AuthContext", () => {
  it("loads the current user and handles 401", async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(user);
    const view = render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(screen.getByText("a@b.com:false")).toBeInTheDocument(),
    );
    view.unmount();
    vi.mocked(getCurrentUser).mockRejectedValueOnce({ statusCode: 401 });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(screen.getByText("signed out:false")).toBeInTheDocument(),
    );
  });
  it("aborts the initial request on unmount", () => {
    let signal: AbortSignal | undefined;
    vi.mocked(getCurrentUser).mockImplementationOnce((s) => {
      signal = s;
      return new Promise(() => {});
    });
    const view = render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    view.unmount();
    expect(signal?.aborted).toBe(true);
  });
  it("updates on login and logout", async () => {
    vi.mocked(getCurrentUser).mockRejectedValueOnce(new Error("unauthorized"));
    vi.mocked(logoutUser).mockResolvedValue({} as never);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(screen.getByText("signed out:false")).toBeInTheDocument(),
    );
    await act(async () => {
      screen.getByText("login").click();
    });
    expect(screen.getByText("a@b.com:false")).toBeInTheDocument();
    await act(async () => {
      screen.getByText("logout").click();
    });
    await waitFor(() =>
      expect(screen.getByText("signed out:false")).toBeInTheDocument(),
    );
  });
  it("keeps context value stable across unrelated parent renders", async () => {
    vi.mocked(getCurrentUser).mockImplementation(() => new Promise(() => {}));
    const values: ReturnType<typeof useAuth>[] = [];
    function Parent() {
      const [n, setN] = React.useState(0);
      return (
        <>
          <button onClick={() => setN(n + 1)}>parent</button>
          <span>{n}</span>
          <Probe onValue={(v) => values.push(v)} />
        </>
      );
    }
    const React = await import("react");
    render(
      <AuthProvider>
        <Parent />
      </AuthProvider>,
    );
    const initial = values.at(-1);
    await act(async () => {
      screen.getByText("parent").click();
    });
    expect(values.at(-1)).toBe(initial);
  });
});
