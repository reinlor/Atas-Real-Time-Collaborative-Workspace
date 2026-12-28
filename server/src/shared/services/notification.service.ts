import type { Types } from "mongoose";
import { Notification } from "@/modules/notification/notification.model.js";
import { getIO } from "@/config/socket.js";
import { logger, sanitizedError } from "@/shared/utils/index.js";
import { invalidateUserCaches } from "./cache.service.js";

const notificationLogger = logger.child({ module: "NotificationService" });

export interface CreateNotificationInput {
    userId: Types.ObjectId | string;
    type: string;
    text: string;
}

export async function createAndEmitNotification({
    userId,
    type,
    text,
}: CreateNotificationInput) {
    try {
        const notification = await Notification.create({
            userId,
            type,
            text,
            read: false,
        });
        await invalidateUserCaches(userId);

        const notificationRoom = String(userId);
        getIO().to(notificationRoom).emit("new_notification", notification);

        return notification;
    } catch (error) {
        notificationLogger.error(
            { err: sanitizedError(error), userId: userId.toString(), type },
            "Failed to send notification",
        );
        return null;
    }
}
