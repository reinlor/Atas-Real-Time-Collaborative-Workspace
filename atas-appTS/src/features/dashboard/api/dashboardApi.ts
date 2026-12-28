import { apiRequest } from "@/lib/apiClient";
import type { DashboardResponse } from "../types/dashboard.types";
export const dashboardApi = {
  get: () => apiRequest<DashboardResponse>("/api/dashboard/get"),
};
