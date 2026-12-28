import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import * as notificationService from "./notification.service.js";
import { notificationListQuerySchema } from "./notification.schema.js";
import { createSuccessResponse, createErrorResponse } from "@/shared/utils/apiResponse.js";
import type { NotificationDTO, NotificationListDTO, MarkAllReadDTO } from "./notification.types.js";

function paramString(param: string | string[] | undefined): string {
    return typeof param === "string" ? param : "";
}

function authenticatedUserId(req: Request, res: Response): string | null {
    const userId = req.user?.id;
    if (!userId) {
        res.status(401).json(createErrorResponse(401, "Authentication required"));
        return null;
    }
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        res.status(400).json(createErrorResponse(400, "Invalid user ID format"));
        return null;
    }
    return userId;
}

export const getNotification = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = authenticatedUserId(req, res);
        if (!userId) return;
        const parsed = notificationListQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            return res.status(400).json(createErrorResponse(400, parsed.error.issues[0]?.message ?? "Invalid pagination"));
        }
        const result = await notificationService.getNotifications(userId, parsed.data);
        return res.status(200).json(createSuccessResponse<NotificationListDTO>(result));
    } catch (error) { next(error); }
};

export const markAsRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = authenticatedUserId(req, res);
        if (!userId) return;
        const id = paramString(req.params.id);
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json(createErrorResponse(400, "Invalid notification ID format"));
        }
        const notification = await notificationService.markNotificationAsRead(userId, id);
        return res.status(200).json(createSuccessResponse<NotificationDTO>(notification));
    } catch (error) { next(error); }
};

export const markAllAsRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = authenticatedUserId(req, res);
        if (!userId) return;
        const result = await notificationService.markAllNotificationsAsRead(userId);
        return res.status(200).json(createSuccessResponse<MarkAllReadDTO>(result));
    } catch (error) { next(error); }
};
