import mongoose, { Schema, model } from "mongoose";
import { IActivity } from "./activity.schema.js";

const activitySchema = new Schema<IActivity>({
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Account' },
    actorId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Account' },
    type: { type: String, required: true },
    text: { type: String, required: true }
}, { timestamps: true });

export const Activity = model<IActivity>('Activity', activitySchema);