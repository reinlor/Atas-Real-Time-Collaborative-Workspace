import { redisClient } from "@/config/redis.js";
import { logger, sanitizedError } from "@/shared/utils/index.js";

const cacheLogger = logger.child({ module: "CacheService" });

export async function getJson<T = unknown>(key: string): Promise<T | null> {
    if (!redisClient.isReady) return null;

    try {
        const value = await redisClient.get(key);
        return value ? (JSON.parse(value) as T) : null;
    } catch (error) {
        cacheLogger.warn({ err: sanitizedError(error), key }, "Redis cache read failed");
        return null;
    }
}

export async function setJson(
    key: string,
    value: unknown,
    seconds = 60,
): Promise<void> {
    if (!redisClient.isReady) return;

    try {
        await redisClient.set(key, JSON.stringify(value), { EX: seconds });
    } catch (error) {
        cacheLogger.warn({ err: sanitizedError(error), key }, "Redis cache write failed");
    }
}

export async function deleteKeys(...keys: Array<string | string[] | null | undefined>): Promise<number> {
    if (!redisClient.isReady) return 0;

    const validKeys = keys
        .flat()
        .filter((key): key is string => typeof key === "string" && key.length > 0);
    if (validKeys.length === 0) return 0;

    try {
        return await redisClient.del(validKeys);
    } catch (error) {
        cacheLogger.warn({ err: sanitizedError(error), keys: validKeys }, "Redis cache delete failed");
        return 0;
    }
}

export async function deleteByPattern(pattern: string): Promise<void> {
    if (!redisClient.isReady) return;

    try {
        const keysToDelete: string[] = [];

        for await (const entry of redisClient.scanIterator({
            MATCH: pattern,
            COUNT: 100,
        })) {
            if (Array.isArray(entry)) {
                keysToDelete.push(...entry);
            } else {
                keysToDelete.push(entry);
            }
        }

        if (keysToDelete.length > 0) {
            await redisClient.del(keysToDelete);
        }
    } catch (error) {
        cacheLogger.warn({ err: sanitizedError(error), pattern }, "Redis cache pattern delete failed");
    }
}

export async function invalidateUserCaches(userId: { toString(): string }): Promise<void> {
    const id = userId.toString();
    await Promise.all([
        deleteByPattern(`tasks:${id}:*`),
        deleteKeys(
            `dashboard:${id}`,
            `activity:${id}`,
            `notifications:${id}`,
            `boards:${id}`,
            `teams:${id}`,
        ),
    ]);
}

export async function invalidateTaskCaches(taskId: { toString(): string }): Promise<void> {
    await deleteByPattern(`task:${taskId.toString()}:*`);
}

export async function invalidateTeamCaches(teamId: { toString(): string }): Promise<void> {
    await deleteKeys(`team:${teamId.toString()}`);
}
