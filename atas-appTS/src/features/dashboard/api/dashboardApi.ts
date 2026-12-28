import { apiRequest } from "@/lib/apiClient";
import type { DashboardResponse } from "../types/dashboard.types";

export const dashboardApi = {
  get: (signal?: AbortSignal) => apiRequest<DashboardResponse>(
    "/api/dashboard/get",
    { signal })
  ,
};
