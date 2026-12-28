import type { Server as HttpServer } from "http";
import { Server, type Socket } from "socket.io";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "./env.js";
import { AUTH_COOKIE_NAME } from "@/shared/utils/cookie.js";
import { Account } from "@/modules/account/account.model.js";
import { Card } from "@/modules/kanban/kanban.model.js";
import { getBoardAccess } from "@/modules/kanban/kanban.service.js";
import { Task } from "@/modules/task/task.model.js";
import { resolveTaskPermissions } from "@/modules/task/task.service.js";

interface AuthUser extends JwtPayload { id?: string; sub?: string; role?: string }
interface Participant { id: string; username: string; editing?: boolean }
interface RoomState { roomName: string; members: Map<string, Participant> }

let io: Server | null = null;
const boardRooms = new Map<string, RoomState>();
const taskRooms = new Map<string, RoomState>();

function extractTokenFromCookie(cookieHeader: string, cookieName = AUTH_COOKIE_NAME): string | undefined {
    for (const part of cookieHeader.split(";")) {
        const trimmed = part.trim();
        if (trimmed.startsWith(`${cookieName}=`)) {
            try { return decodeURIComponent(trimmed.slice(cookieName.length + 1)) || undefined; }
            catch { return undefined; }
        }
    }
    return undefined;
}

function userIdFor(socket: Socket): string { return String((socket.data.user as AuthUser).id); }
function uniqueParticipants(state: RoomState | undefined): Participant[] {
    const users = new Map<string, Participant>();
    for (const participant of state?.members.values() ?? []) users.set(String(participant.id), participant);
    return [...users.values()];
}
function emitPresence(target: Server, event: "board_presence" | "task_presence", states: Map<string, RoomState>, key: string): void {
    target.to(states.get(key)?.roomName ?? `${event === "board_presence" ? "board" : "task"}:${key}`).emit(event, { users: uniqueParticipants(states.get(key)) });
}

async function participantFor(socket: Socket, editing = false): Promise<Participant> {
    const id = userIdFor(socket);
    const account = await Account.findById(id).select("username").lean();
    return { id, username: account?.username || "Someone", ...(editing ? { editing } : {}) };
}

function leaveRoom(socket: Socket, states: Map<string, RoomState>, key: string | undefined, presenceEvent: "board_presence" | "task_presence"): void {
    if (!key) return;
    const id = String(key);
    const state = states.get(id);
    if (!state) return;
    state.members.delete(socket.id);
    void socket.leave(state.roomName);
    if (state.members.size === 0) states.delete(id);
    emitPresence(io!, presenceEvent, states, id);
}

export function initSocket(server: HttpServer): Server {
    io = new Server(server, { cors: { origin: env.ORIGIN_URI, credentials: true } });
    io.use((socket: Socket, next) => {
        const token = extractTokenFromCookie(socket.handshake.headers.cookie ?? "");
        if (!token) return next(new Error("Authentication required"));
        jwt.verify(token, env.JWT_SECRET, (error, decoded) => {
            if (error || !decoded || typeof decoded === "string") return next(new Error("Invalid authentication token"));
            const user = decoded as AuthUser;
            const id = user.id ?? user.sub;
            if (!id || typeof id !== "string") return next(new Error("Invalid authentication token"));
            socket.data.user = { ...user, id: String(id) };
            next();
        });
    });

    io.on("connection", (socket: Socket) => {
        const userId = userIdFor(socket);
        socket.join(userId);
        socket.data.boardId = undefined;
        socket.data.taskId = undefined;

        socket.on("join_board", async (rawBoardId: string, acknowledge?: (result: { ok?: true; error?: string }) => void) => {
            const boardId = String(rawBoardId ?? "");
            try {
                if (!boardId) return acknowledge?.({ error: "A board is required" });
                const access = await getBoardAccess(boardId, userId);
                if (!access.canView) return acknowledge?.({ error: "You do not have access to this board" });
                if (socket.data.boardId !== boardId) leaveRoom(socket, boardRooms, socket.data.boardId, "board_presence");
                const state = boardRooms.get(boardId) ?? { roomName: `board:${boardId}`, members: new Map<string, Participant>() };
                boardRooms.set(boardId, state);
                await socket.join(state.roomName);
                state.members.set(socket.id, await participantFor(socket));
                socket.data.boardId = boardId;
                acknowledge?.({ ok: true });
                emitPresence(io!, "board_presence", boardRooms, boardId);
            } catch { acknowledge?.({ error: "Unable to join board room" }); }
        });
        socket.on("leave_board", (rawBoardId: string) => {
            const boardId = String(rawBoardId ?? "");
            if (socket.data.boardId === boardId) { leaveRoom(socket, boardRooms, boardId, "board_presence"); socket.data.boardId = undefined; }
        });
        socket.on("card_moved", async (data: { boardId?: string; cardId?: string; sourceColumnId?: string; destinationColumnId?: string; newPosition?: number }) => {
            if (!data || String(data.boardId) !== socket.data.boardId || !data.boardId || !data.cardId || !data.sourceColumnId || !data.destinationColumnId || !Number.isInteger(data.newPosition) || Number(data.newPosition) < 0) return;
            try {
                const access = await getBoardAccess(data.boardId, userId);
                const card = await Card.findOne({ _id: data.cardId, boardId: data.boardId });
                if (!access.canEdit || !card || card.columnId.toString() !== data.destinationColumnId || !access.board?.columns.id(data.destinationColumnId)) return;
                socket.to(`board:${String(data.boardId)}`).emit("card_moved_sync", {
                    cardId: data.cardId,
                    sourceColumnId: data.sourceColumnId,
                    destinationColumnId: data.destinationColumnId,
                    newPosition: Number(data.newPosition),
                });
            } catch { /* Ignore invalid or inaccessible card movement broadcasts. */ }
        });

        socket.on("join_task", async (rawTaskId: string, acknowledge?: (result: { ok?: true; error?: string }) => void) => {
            const taskId = String(rawTaskId ?? "");
            try {
                const task = taskId ? await Task.findById(taskId) : null;
                const permission = task ? await resolveTaskPermissions(task, userId) : null;
                if (!permission?.hasAccess) return acknowledge?.({ error: "You do not have access to this task" });
                if (socket.data.taskId !== taskId) leaveRoom(socket, taskRooms, socket.data.taskId, "task_presence");
                const state = taskRooms.get(taskId) ?? { roomName: `task:${taskId}`, members: new Map<string, Participant>() };
                taskRooms.set(taskId, state);
                await socket.join(state.roomName);
                state.members.set(socket.id, await participantFor(socket, false));
                socket.data.taskId = taskId;
                acknowledge?.({ ok: true });
                emitPresence(io!, "task_presence", taskRooms, taskId);
            } catch { acknowledge?.({ error: "Unable to join task room" }); }
        });
        socket.on("leave_task", (rawTaskId: string) => {
            const taskId = String(rawTaskId ?? "");
            if (socket.data.taskId === taskId) { leaveRoom(socket, taskRooms, taskId, "task_presence"); socket.data.taskId = undefined; }
        });
        socket.on("task_editing", (editing: boolean) => {
            const taskId = socket.data.taskId;
            const participant = taskRooms.get(String(taskId))?.members.get(socket.id);
            if (!taskId || !participant) return;
            participant.editing = Boolean(editing);
            socket.to(`task:${String(taskId)}`).emit("task_editing", { userId, username: participant.username, editing: participant.editing });
            emitPresence(io!, "task_presence", taskRooms, String(taskId));
        });
        socket.on("task_change", (change: unknown) => {
            const taskId = socket.data.taskId;
            if (taskId && taskRooms.get(String(taskId))?.members.has(socket.id)) socket.to(`task:${String(taskId)}`).emit("task_change", change);
        });

        socket.on("disconnecting", () => {
            const boardId = socket.data.boardId;
            const taskId = socket.data.taskId;
            leaveRoom(socket, boardRooms, boardId, "board_presence");
            leaveRoom(socket, taskRooms, taskId, "task_presence");
            socket.data.boardId = undefined;
            socket.data.taskId = undefined;
        });
    });
    return io;
}

export function getIO(): Server {
    if (!io) throw new Error("Socket.io not initialized!");
    return io;
}
