import type { HydratedDocument, Model, Types } from "mongoose";
import type { INotification } from "./notification.schema.js";

export interface NotificationTimestamps {
    createdAt: Date;
    updatedAt: Date;
}

export type NotificationDocument = HydratedDocument<INotification & NotificationTimestamps>;
export type NotificationModel = Model<INotification & NotificationTimestamps>;

export interface NotificationDTO {
    _id: Types.ObjectId | string;
    type: string;
    text: string;
    userId: Types.ObjectId | string;
    read: boolean;
    createdAt: Date;
    updatedAt?: Date;
}

export interface NotificationListDTO {
    notifications: NotificationDTO[];
    pagination: { page: number; limit: number; count: number; hasMore: boolean };
}

export interface MarkAllReadDTO {
    message: string;
    modifiedCount: number;
}
