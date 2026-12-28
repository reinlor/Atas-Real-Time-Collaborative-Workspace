import type { JwtPayload } from "jsonwebtoken";

declare global {
    interface UserPayload extends JwtPayload {
        id: string;
    }
}

declare module "socket.io" {
    interface SocketData {
        user?: UserPayload;
        boardId?: string;
        taskId?: string;
    }
}

export {};
