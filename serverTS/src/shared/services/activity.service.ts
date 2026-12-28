import type { Types } from "mongoose";
import { Activity } from "@/modules/activity/activity.model.js";
import { logger, sanitizedError } from "@/shared/utils/index.js";
import { invalidateUserCaches } from "./cache.service.js";

const activityLogger = logger.child({ module: "ActivityService" });

export interface CreateActivityInput {
    userId: Types.ObjectId | string;
    actorId: Types.ObjectId | string;
    type: string;
    text: string;
}

export interface CreateActivityForUsersInput {
    userIds: Array<Types.ObjectId | string>;
    actorId: Types.ObjectId | string;
    type: string;
    text: string;
}

export async function createActivity({
    userId,
    actorId,
    type,
    text,
}: CreateActivityInput) {
    try {
        const activity = await Activity.create({ userId, actorId, type, text });
        await invalidateUserCaches(userId);
        return activity;
    } catch (error) {
        activityLogger.error(
            { err: sanitizedError(error), userId: userId.toString(), type },
            "Failed to create activity",
        );
        return null;
    }
}

export async function createActivityForUsers({
    userIds,
    actorId,
    type,
    text,
}: CreateActivityForUsersInput): Promise<void> {
    const uniqueUserIds = [...new Set(userIds.map((userId) => userId.toString()))];
    await Promise.all(
        uniqueUserIds.map((userId) => createActivity({ userId, actorId, type, text })),
    );
}
