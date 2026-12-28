import { apiRequest } from "@/lib/apiClient";
import type {
  CreateTaskInput,
  DeleteTaskResponse,
  Task,
  TaskDetail,
  TaskListQuery,
  UpdateTaskInput,
  UpdateTaskResponse,
} from "../types/task.types";
const queryString = (query: TaskListQuery = {}) => {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.sort) params.set("sort", query.sort);
  if (query.scope) params.set("scope", query.scope);
  const value = params.toString();
  return value ? `?${value}` : "";
};
export const taskApi = {
  list: (query?: TaskListQuery, signal?: AbortSignal) =>
    apiRequest<Task[] | { tasks: Task[] }>(
      `/api/task/get${queryString(query)}`,
      { signal },
    ),
  get: (id: string) =>
    apiRequest<TaskDetail>(`/api/task/get/${encodeURIComponent(id)}`),
  create: (input: CreateTaskInput) =>
    apiRequest<Task, CreateTaskInput>("/api/task/create", {
      method: "POST",
      body: input,
    }),
  update: (id: string, input: UpdateTaskInput) =>
    apiRequest<UpdateTaskResponse, UpdateTaskInput>(
      `/api/task/update/${encodeURIComponent(id)}`,
      { method: "PATCH", body: input },
    ),
  share: (id: string, teamId: string) =>
    apiRequest<UpdateTaskResponse, UpdateTaskInput>(
      `/api/task/update/${encodeURIComponent(id)}`,
      { method: "PATCH", body: { team: teamId } },
    ),
  unshare: (id: string) =>
    apiRequest<UpdateTaskResponse, UpdateTaskInput>(
      `/api/task/update/${encodeURIComponent(id)}`,
      { method: "PATCH", body: { team: null } },
    ),
  delete: (id: string) =>
    apiRequest<DeleteTaskResponse>(
      `/api/task/delete/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ),
};
