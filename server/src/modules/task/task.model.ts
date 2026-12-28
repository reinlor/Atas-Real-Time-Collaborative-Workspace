import mongoose, { Schema, model } from "mongoose";
import type { ITask } from "./task.schema.js";

const taskSchema = new Schema<ITask>(
    {
        title: {
            type: String,
            required: true,
            minlength: 1,
            maxlength: 150,
            trim: true,
        },
        content: {
            type: String,
            default: "",
        },
        status: {
            type: String,
            enum: ["Pending", "In Progress", "Complete"],
            required: true,
            default: "Pending",
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Account",
            required: true,
        },
        team: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Team",
            default: null,
        },
    },
    {
        timestamps: true,
        strict: true,
        strictQuery: true,
        optimisticConcurrency: true,
    },
);

// ESR (Equality, Sort, Range) compound indexes for task query patterns:
// 1. Local/owner tasks filtered by team and status, sorted by updatedAt/createdAt
taskSchema.index(
    { createdBy: 1, team: 1, status: 1, updatedAt: -1, createdAt: -1 },
    { name: "idx_task_owner_team_status_sort" },
);

// 2. Shared team tasks ($in on team) filtered by status, sorted by updatedAt/createdAt
taskSchema.index(
    { team: 1, status: 1, updatedAt: -1, createdAt: -1 },
    { name: "idx_task_team_status_sort" },
);

// 3. All owner tasks (used by $or branch in scope=all queries) sorted by updatedAt/createdAt
taskSchema.index(
    { createdBy: 1, updatedAt: -1, createdAt: -1 },
    { name: "idx_task_owner_sort" },
);

export const Task = model<ITask>("Task", taskSchema);
