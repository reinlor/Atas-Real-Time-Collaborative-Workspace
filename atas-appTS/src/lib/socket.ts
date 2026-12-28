import { io, type Socket } from "socket.io-client";
import { env } from "@/config/env";
export interface TaskChange {
  title?: string;
  content?: string;
  status?: string;
}
export interface TaskPresence {
  users?: unknown[];
}
export interface JoinTaskAck {
  error?: string;
}
export interface ClientToServerEvents {
  join_task: (
    taskId: string,
    acknowledge: (result?: JoinTaskAck) => void,
  ) => void;
  task_change: (change: TaskChange) => void;
  task_editing: (editing: boolean) => void;
}
export interface ServerToClientEvents {
  task_presence: (presence: TaskPresence) => void;
  task_change: (change: TaskChange) => void;
}
export type TaskSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
export function createSocket(): TaskSocket {
  return io(env.apiBaseUrl, { withCredentials: true, autoConnect: false });
}
