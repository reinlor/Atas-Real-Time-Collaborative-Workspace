import mongoose, { Schema, model } from "mongoose";
import { INotification } from './notification.schema.js';

const notificationSchema = new Schema<INotification>({
    type: { type: String, required: true },
    text: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Account' },
    read: { type: Boolean, default: false }
}, { timestamps: true })

export const Notification = model<INotification>('Notification', notificationSchema);