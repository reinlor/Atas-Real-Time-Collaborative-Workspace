import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NotificationBell from "@/features/notifications/components/NotificationBell";
import { notificationApi } from "@/features/notifications/api/notificationApi";
import { createSocket } from "@/lib/socket";
import { useAuth } from "@/features/auth/context/AuthContext";

vi.mock("@/features/notifications/api/notificationApi", () => ({
  notificationApi: { list: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() },
}));
vi.mock("@/lib/socket", () => ({ createSocket: vi.fn() }));
vi.mock("@/features/auth/context/AuthContext", () => ({ useAuth: vi.fn() }));

const first = {
  _id: "n1",
  type: "share",
  text: "Task shared",
  userId: "me",
  read: false,
  createdAt: "2026-12-01T10:00:00.000Z",
};
const socket = {
  connected: false,
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  connect: vi.fn(),
  disconnect: vi.fn(),
};

describe("NotificationBell", () => {
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({ user: { _id: "me" } } as never);
    vi.mocked(notificationApi.list)
      .mockReset()
      .mockResolvedValue({
        notifications: [first],
        pagination: { page: 1, limit: 20, count: 1, hasMore: false },
      });
    vi.mocked(notificationApi.markRead)
      .mockReset()
      .mockResolvedValue({ message: "ok" });
    vi.mocked(createSocket)
      .mockReset()
      .mockReturnValue(socket as never);
    for (const method of [
      socket.on,
      socket.off,
      socket.emit,
      socket.connect,
      socket.disconnect,
    ])
      vi.mocked(method).mockReset();
  });

  it("shows unread count and marks a notification read", async () => {
    const user = userEvent.setup();
    render(<NotificationBell />);
    expect(await screen.findByText("1")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Notifications" }));
    await user.click(screen.getByRole("button", { name: /Task shared/ }));
    await waitFor(() =>
      expect(notificationApi.markRead).toHaveBeenCalledWith("n1"),
    );
    expect(screen.queryByText("1")).not.toBeInTheDocument();
  });

  it("adds incoming socket notifications and cleans up its listeners", async () => {
    const view = render(<NotificationBell />);
    await screen.findByText("1");
    const listener = vi
      .mocked(socket.on)
      .mock.calls.find(([name]) => name === "new_notification")?.[1];
    expect(listener).toBeDefined();
    (listener as (item: typeof first) => void)({
      ...first,
      _id: "n2",
      text: "New invite",
    });
    expect(await screen.findByText("2")).toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Notifications" }));
    expect(screen.getByText("New invite")).toBeInTheDocument();
    view.unmount();
    expect(socket.off).toHaveBeenCalledWith("new_notification", listener);
    expect(socket.disconnect).toHaveBeenCalledOnce();
  });
});
