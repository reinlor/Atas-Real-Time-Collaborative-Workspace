import mongoose from "mongoose";
import { Notification } from "./notification.model.js";
import { AppError } from "@/middleware/errorHandler.js";
import { getJson, setJson, invalidateUserCaches } from "@/shared/services/index.js";
import type { NotificationDTO, NotificationListDTO, MarkAllReadDTO } from "./notification.types.js";
import type { NotificationListQuery } from "./notification.schema.js";

const CACHE_TTL_SECONDS = 60;

export async function getNotifications(
    userId: string,
    { page, limit }: NotificationListQuery,
): Promise<NotificationListDTO> {
    const cacheKey = "notifications:" + userId;
    const shouldCache = page === 1 && limit === 20;
    if (shouldCache) {
        const cached = await getJson<NotificationListDTO>(cacheKey);
        if (cached) return cached;
    }

    const notifications = await Notification.find({ userId })
        .select("type text userId read createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    const count = await Notification.countDocuments({ userId });
    const response: NotificationListDTO = {
        notifications: notifications as unknown as NotificationDTO[],
        pagination: { page, limit, count, hasMore: page * limit < count },
    };
    if (shouldCache) await setJson(cacheKey, response, CACHE_TTL_SECONDS);
    return response;
}

export async function markNotificationAsRead(
    userId: string,
    notificationId: string,
): Promise<NotificationDTO> {
    const notification = await Notification.findOneAndUpdate(
        { _id: notificationId, userId },
        { $set: { read: true } },
        { new: true, runValidators: true },
    ).select("type text userId read createdAt").lean();

    if (!notification) throw new AppError("Notification not found", 404);
    await invalidateUserCaches(new mongoose.Types.ObjectId(userId));
    return notification as unknown as NotificationDTO;
}

export async function markAllNotificationsAsRead(userId: string): Promise<MarkAllReadDTO> {
    const result = await Notification.updateMany(
        { userId, read: false },
        { $set: { read: true } },
    );
    await invalidateUserCaches(new mongoose.Types.ObjectId(userId));
    return { message: "All marked as read", modifiedCount: result.modifiedCount };
}
