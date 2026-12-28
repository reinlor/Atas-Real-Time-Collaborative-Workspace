import { apiRequest } from "@/lib/apiClient";
import type { ActivityList } from "../types/activity.types";
export const activityApi = {
  list: (page?: number, limit?: number) =>
    apiRequest<ActivityList>(
      `/api/activity${page ? `?page=${page}&limit=${limit ?? 20}` : ""}`,
    ),
};
