import mongoose, { Schema, model } from "mongoose";
import type { IDashboard, RecentTaskSnapshot } from "./dashboard.schema.js";

const recentTaskSchema = new Schema<RecentTaskSnapshot>(
    {
        title: { type: String, required: true },
        status: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
    },
    { _id: false },
);

const dashboardSchema = new Schema<IDashboard>(
    {
        stats: {
            totalTask: { type: Number, default: 0 },
            inProgress: { type: Number, default: 0 },
            completed: { type: Number, default: 0 },
            shared: { type: Number, default: 0 },
        },
        recentTask: { type: [recentTaskSchema], default: [] },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            ref: "Account",
        },
    },
    {
        timestamps: true,
        strict: true,
        strictQuery: true,
    },
);

// Each user has one dashboard; this equality index also enforces that invariant.
dashboardSchema.index({ userId: 1 }, { unique: true, name: "idx_dashboard_user_unique" });

export const Dashboard = model<IDashboard>("Dashboard", dashboardSchema);
