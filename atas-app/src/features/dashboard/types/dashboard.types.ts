export interface DashboardStats {
  totalTask: number;
  inProgress: number;
  completed: number;
  shared: number;
}
export interface DashboardActivity {
  _id: string;
  userId: string;
  actorId: string | { _id: string; username: string };
  type: string;
  text: string;
  createdAt: string;
}
export interface DashboardTask {
  _id: string;
  title: string;
  content?: string;
  status: string;
  createdBy: string;
  team?: string | null;
  created?: string;
  createdAt?: string;
  updatedAt?: string;
}
export interface DashboardData {
  stats: DashboardStats;
  recentTask: Array<{ title: string; status: string; timestamp: string }>;
  recentActivity: DashboardActivity[];
}
export interface DashboardResponse {
  dashboardData: DashboardData;
  taskData: DashboardTask[];
}
