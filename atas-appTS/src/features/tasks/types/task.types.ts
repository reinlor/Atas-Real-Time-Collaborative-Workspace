export type TaskStatus = "Pending" | "In Progress" | "Complete";
export type TaskStatusFilter = "all" | "pending" | "in progress" | "complete";
export type TaskSortOption = "all" | "latest" | "oldest";
export type TaskScope = "all" | "shared" | "local";
export interface Task {
  _id: string;
  title: string;
  content?: string;
  status: TaskStatus;
  createdBy: string;
  team?: string | null;
  createdAt?: string;
  updatedAt?: string;
}
export interface TaskDetail extends Task {
  isOwner: boolean;
  canEdit: boolean;
}
export interface CreateTaskInput {
  title: string;
  content?: string;
  status: TaskStatus;
}
export interface UpdateTaskInput {
  title?: string;
  content?: string;
  status?: TaskStatus;
  team?: string | null;
}
export interface TaskListQuery {
  status?: TaskStatusFilter;
  sort?: TaskSortOption;
  scope?: TaskScope;
}
export interface UpdateTaskResponse {
  message: string;
  task: Task;
}
export interface DeleteTaskResponse {
  message: string;
}
