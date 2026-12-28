import { z } from "zod";
import mongoose from "mongoose";

export const notificationObjectIdSchema = z.string().refine(
    (value) => mongoose.Types.ObjectId.isValid(value),
    { message: "Invalid Mongoose ObjectId" },
);

export const notificationSchema = z.object({
    type: z.string().min(3).max(250),
    text: z.string().min(3).max(250),
    userId: notificationObjectIdSchema.transform((value) => new mongoose.Types.ObjectId(value)),
    read: z.boolean().default(false),
});

export const notificationListQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export type INotification = z.infer<typeof notificationSchema>;
export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
