import { apiRequest } from "@/lib/apiClient";
import type {
  Team,
  TeamInput,
  TeamList,
  AccountSearchResult,
} from "../types/team.types";

export const teamApi = {
  list: () => apiRequest<TeamList>("/api/team/get"),
  get: (id: string) => apiRequest<Team>(`/api/team/get/${id}`),
  create: (body: TeamInput) =>
    apiRequest<{ message: string; team: Team }, TeamInput>("/api/team/create", {
      method: "POST",
      body,
    }),
  update: (id: string, body: TeamInput) =>
    apiRequest<{ message: string; team: Team }, TeamInput>(
      `/api/team/update/${id}`,
      { method: "PATCH", body },
    ),

  invite: (id: string, members: TeamInput["members"]) =>
    teamApi.update(id, { members }),

  changeRole: (id: string, members: TeamInput["members"]) =>
    teamApi.update(id, { members }),

  removeMember: (id: string, members: TeamInput["members"]) =>
    teamApi.update(id, { members }),

  remove: (id: string) =>
    apiRequest<{ message: string }>(`/api/team/${id}`, { method: "DELETE" }),

  searchMembers: (query: string, signal?: AbortSignal) =>
    apiRequest<AccountSearchResult>(
      `/api/account/search?q=${encodeURIComponent(query)}`,
      { signal },
    ),
};
