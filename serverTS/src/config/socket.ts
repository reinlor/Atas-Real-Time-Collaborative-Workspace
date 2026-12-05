import type { Server as HttpServer } from 'http';
import { Server, type Socket } from 'socket.io';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from './env.js';

interface AuthUser extends JwtPayload {
    id?: string;
    sub?: string;
    role?: string;
}

let io: Server | null = null;

function extractTokenFromCookie(cookieHeader: string, cookieName = 'token'): string | undefined {
    for (const part of cookieHeader.split(';')) {
        const trimmed = part.trim();
        if (trimmed.startsWith(`${cookieName}=`)) {
            const rawValue = trimmed.slice(cookieName.length + 1);
            return rawValue ? decodeURIComponent(rawValue) : undefined;
        }
    }
    return undefined;
}

export function initSocket(server: HttpServer): Server {
    io = new Server(server, {
        cors: {
            origin: env.ORIGIN_URI,
            credentials: true,
        },
    });

    io.use((socket: Socket, next) => {
        const cookies = socket.handshake.headers.cookie ?? '';
        const token = extractTokenFromCookie(cookies, 'token');

        if (!token) {
            return next(new Error('Authentication required'));
        }

        jwt.verify(token, env.JWT_SECRET, (error, decoded) => {
            if (error || !decoded || typeof decoded === 'string') {
                return next(new Error('Invalid authentication token'));
            }

            socket.data.user = decoded as AuthUser;
            next();
        });
    });

    return io;
}

export function getIO(): Server {
    if (!io) {
        throw new Error('Socket.io not initialized!');
    }
    return io;
}