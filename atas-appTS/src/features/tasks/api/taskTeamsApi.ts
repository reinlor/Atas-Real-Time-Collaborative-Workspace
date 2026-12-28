import { apiRequest } from "@/lib/apiClient";
export interface TaskTeam {
  _id: string;
  name: string;
  owner?: string;
  members?: unknown[];
}
export interface TaskTeamsResponse {
  teams: TaskTeam[];
}
export const taskTeamsApi = {
  list: () => apiRequest<TaskTeamsResponse>("/api/team/get"),
};
