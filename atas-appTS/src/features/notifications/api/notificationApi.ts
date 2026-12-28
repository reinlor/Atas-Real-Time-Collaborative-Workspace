import { apiRequest } from "@/lib/apiClient";
import type { NotificationList } from "../types/notification.types";
export const notificationApi = {
  list: () => apiRequest<NotificationList>("/api/notification"),
  markRead: (id: string) =>
    apiRequest<{ message: string }>(`/api/notification/${id}/read`, {
      method: "PATCH",
    }),
  markAllRead: () =>
    apiRequest<{ message: string; modifiedCount: number }>(
      "/api/notification/read-all",
      { method: "PATCH" },
    ),
};
