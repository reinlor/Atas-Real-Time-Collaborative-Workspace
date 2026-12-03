import { createClient } from "redis";
import { env } from "./env.js";
import { logger, sanitizedError } from "../shared/utils/index.js";

const redisLogger = logger.child({ module: "Redis" });

export type RedisClient = ReturnType<typeof createClient>;
export type RedisOptions = Parameters<typeof createClient>[0];

let hasBeenReady = false;
let shuttingDown = false;
let connectPromise: Promise<void> | null = null;

const CONNECT_TIMEOUT_MS = 5_000;
const MAX_STARTUP_RETRIES = 10;
const MAX_BACKOFF_MS = 3_000;
const PING_TIMEOUT_MS = 2_000;
const QUIT_TIMEOUT_MS = 5_000;

const withTimeout = async <T>(promise: Promise<T>, ms: number, message: string): Promise<T> => {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

export const redisClient = createClient({
    url: env.REDIS_URL,
    socket: {
        connectTimeout: CONNECT_TIMEOUT_MS,
        reconnectStrategy: (retries: number) => {
            if (!hasBeenReady && retries >= MAX_STARTUP_RETRIES) {
                return new Error("Unable to establish initial Redis connection");
            }
            const backoff = Math.min(2 ** retries * 50, MAX_BACKOFF_MS);
            const jitter = Math.floor(Math.random() * 100);
            return backoff + jitter;
        },
    },
});

// Event listeners
redisClient.on("ready", () => redisLogger.info("Redis ready"));
redisClient.on("end", () => redisLogger.warn("Redis disconnected"));
redisClient.on("reconnecting", () => redisLogger.warn("Redis reconnecting..."));
redisClient.on("error", (err) => redisLogger.error({ err }, "Redis client error"));

export const redisConnect = async (): Promise<void> => {
    if (redisClient.isReady) return;
    if (connectPromise) return connectPromise;
    if (redisClient.isOpen) return;

    shuttingDown = false;
    connectPromise = (async () => {
        try {
            await redisClient.connect();
        } catch (error) {
            redisLogger.error({ err: sanitizedError(error) }, "Failed to initialize Redis connection");
            throw error;
        } finally {
            connectPromise = null;
        }
    })();

    return connectPromise;
};

export const redisDisconnect = async (): Promise<void> => {
    if (!redisClient.isOpen) return;

    shuttingDown = true;
    try {
        await withTimeout(redisClient.quit(), QUIT_TIMEOUT_MS, "Redis quit timed out");
    } catch (error) {
        redisLogger.error(
            { err: sanitizedError(error) },
            "Redis shutdown failed, forcing disconnect"
        );
        try {
            redisClient.destroy();
        } catch (destroyError) {
            redisLogger.debug(
                { err: sanitizedError(destroyError) },
                "Failed to destroy Redis client during forced disconnect"
            );
        }
    }
};

export const isRedisConnected = async (): Promise<boolean> => {
    if (!redisClient.isReady) return false;

    try {
        const response = await withTimeout(
            redisClient.ping(),
            PING_TIMEOUT_MS,
            "Redis ping timed out"
        );
        return response === "PONG";
    } catch (error) {
        redisLogger.warn({ err: sanitizedError(error) }, "Redis health check failed");
        return false;
    }
};