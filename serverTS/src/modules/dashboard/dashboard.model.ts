import mongoose, { Schema, model } from "mongoose";
import { IDashboard } from "./dashboard.schema.js";

const dashboardSchema = new Schema<IDashboard>({
    stats: {
        totalTask: { type: Number, default: 0 },
        inProgress: { type: Number, default: 0 },
        completed: { type: Number, default: 0 },
        shared: { type: Number, default: 0 }
    },
    recentTask: [{
        title: { type: String },
        status: { type: String },
        timestamp: { type: Date, default: Date.now }
    }],
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Account' }
}, { timestamps: true })

export const Dashboard = model<IDashboard>('Dashboard', dashboardSchema);