import { io, type Socket } from 'socket.io-client';
import { env } from '@/config/env';
export interface TaskChange { title?: string; content?: string; status?: string }
export interface TaskPresence { users?: unknown[] }
export interface JoinTaskAck { error?: string }
export interface ClientUserPresence { id: string; username: string }
export interface BoardPresence { users: ClientUserPresence[] }
export interface JoinBoardAck { ok?: true; error?: string }
export interface CardMovedEvent { boardId: string; cardId: string; sourceColumnId: string; destinationColumnId: string; newPosition: number }
export interface NotificationEvent { _id: string; type: string; text: string; userId: string; read: boolean; createdAt: string; updatedAt?: string }
export interface ClientToServerEvents {
 join_task: (taskId: string, acknowledge: (result?: JoinTaskAck) => void) => void;
 task_change: (change: TaskChange) => void;
 task_editing: (editing: boolean) => void;
 join_board: (boardId: string, acknowledge: (result?: JoinBoardAck) => void) => void;
 leave_board: (boardId: string) => void;
 card_moved: (data: CardMovedEvent) => void;
 notif_bell: (userId: string) => void;
}
export interface ServerToClientEvents {
 task_presence: (presence: TaskPresence) => void;
 task_change: (change: TaskChange) => void;
 board_presence: (presence: BoardPresence) => void;
 card_moved_sync: (data: Omit<CardMovedEvent, 'boardId'>) => void;
 new_notification: (notification: NotificationEvent) => void;
}
export type TaskSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
export function createSocket(): TaskSocket { return io(env.apiBaseUrl, { withCredentials: true, autoConnect: false }); }
