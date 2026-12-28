import mongoose, { Schema, model } from "mongoose";
import type { INotification } from "./notification.schema.js";

const notificationModelSchema = new Schema<INotification>(
    {
        type: { type: String, required: true, minlength: 3, maxlength: 250 },
        text: { type: String, required: true, minlength: 3, maxlength: 250 },
        userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "Account" },
        read: { type: Boolean, default: false },
    },
    { timestamps: true, strict: true, strictQuery: true },
);

// Equality by user, followed by newest-first list ordering.
notificationModelSchema.index(
    { userId: 1, createdAt: -1 },
    { name: "idx_notification_user_created_at" },
);

// Equality by user and read state supports mark-all-as-read efficiently.
notificationModelSchema.index(
    { userId: 1, read: 1 },
    { name: "idx_notification_user_read" },
);

export const Notification = model<INotification>("Notification", notificationModelSchema);
