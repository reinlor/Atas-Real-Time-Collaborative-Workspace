import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, SquareCheck, Users } from "lucide-react";
import { toast } from "react-toastify";
import { useAuth } from "@/features/auth/context/AuthContext";
import { notificationApi } from "../api/notificationApi";
import type { Notification } from "../types/notification.types";
import { createSocket } from "@/lib/socket";

const TYPE_ICON = {
  share: Users,
  role: Users,
  invite: Users,
  update: SquareCheck,
};

export default function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications],
  );

  useEffect(() => {
    if (!user?._id) return;
    let active = true;
    const socket = createSocket();
    void notificationApi
      .list()
      .then((response) => {
        if (active) {
          const incoming = response.notifications ?? [];
          setNotifications((current) => {
            const byId = new Map(incoming.map((item) => [item._id, item]));
            current.forEach((item) => byId.set(item._id, item));
            return [...byId.values()];
          });
        }
      })
      .catch((error: unknown) => {
        if (
          active &&
          (!(error instanceof Error) || !error.message.includes("404"))
        )
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to load notifications.",
          );
      });
    const onNotification = (item: Notification) =>
      setNotifications((current) => [
        item,
        ...current.filter((existing) => existing._id !== item._id),
      ]);
    socket.on("new_notification", onNotification);
    if (!socket.connected) socket.connect();
    return () => {
      active = false;
      socket.off("new_notification", onNotification);
      socket.disconnect();
    };
  }, [user?._id]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const toggle = useCallback(() => setOpen((value) => !value), []);
  const markRead = useCallback(async (id: string) => {
    setNotifications((current) =>
      current.map((item) => (item._id === id ? { ...item, read: true } : item)),
    );
    try {
      await notificationApi.markRead(id);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to mark notification read.",
      );
    }
  }, []);
  const markAllRead = useCallback(async () => {
    setNotifications((current) =>
      current.map((item) => ({ ...item, read: true })),
    );
    try {
      await notificationApi.markAllRead();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to mark notifications read.",
      );
    }
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={toggle}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative cursor-pointer text-secondary transition-colors hover:text-primary"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-medium text-primary">
            {unreadCount}
          </span>
        )}
      </button>
      <div
        className={`absolute right-0 top-full z-50 mt-2 flex w-80 max-w-[calc(100vw-3rem)] origin-top-right flex-col overflow-hidden rounded-2xl border border-divider bg-input shadow-2xl shadow-black/40 transition-all duration-150 ${open ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}
      >
        <div className="flex items-center justify-between border-b border-divider px-4 py-3">
          <p className="text-sm font-medium text-primary">Notifications</p>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="cursor-pointer text-xs text-brand transition hover:brightness-110"
            >
              Mark all read
            </button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="py-6 text-center text-sm text-secondary">
              You're all caught up.
            </p>
          ) : (
            notifications.map((item) => {
              const Icon =
                TYPE_ICON[item.type as keyof typeof TYPE_ICON] ?? Bell;
              return (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => void markRead(item._id)}
                  className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-main ${!item.read ? "bg-brand/5" : ""}`}
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brand/30 bg-brand/15">
                    <Icon className="h-3.5 w-3.5 text-brand" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm leading-snug text-primary">
                      {item.text}
                    </span>
                    <span className="mt-0.5 block text-xs text-accent-color">
                      {new Date(item.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </span>
                  {!item.read && (
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
