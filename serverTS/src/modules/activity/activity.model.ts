import mongoose, { Schema, model } from "mongoose";
import type { IActivity } from "./activity.schema.js";

const activitySchema = new Schema<IActivity>(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "Account" },
        actorId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "Account" },
        type: { type: String, required: true, minlength: 3, maxlength: 250 },
        text: { type: String, required: true, minlength: 3, maxlength: 250 },
    },
    { timestamps: { createdAt: true, updatedAt: false }, strict: true, strictQuery: true },
);

// Equality by recipient, then newest-first listing. Supports the activity feed without
// a separate createdAt index that would not serve a feed query on its own.
activitySchema.index({ userId: 1, createdAt: -1 }, { name: "idx_activity_user_created_at" });

export const Activity = model<IActivity>("Activity", activitySchema);
