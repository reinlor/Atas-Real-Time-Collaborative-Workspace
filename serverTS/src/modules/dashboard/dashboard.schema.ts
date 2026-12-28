import { z } from "zod";
import mongoose from "mongoose";

export const dashboardStatSchema = z.object({
    totalTask: z.number().default(0),
    inProgress: z.number().default(0),
    completed: z.number().default(0),
    shared: z.number().default(0),
});

export const recentTaskSchema = z.object({
    title: z.string(),
    status: z.string(),
    timestamp: z.coerce.date().default(() => new Date()),
});

export const dashboardSchema = z.object({
    stats: dashboardStatSchema.default(() => ({
        totalTask: 0,
        inProgress: 0,
        completed: 0,
        shared: 0,
    })),
    recentTask: z.array(recentTaskSchema).max(10).default([]),
    userId: z.union([
        z.instanceof(mongoose.Types.ObjectId),
        z.string().refine((value) => mongoose.Types.ObjectId.isValid(value), {
            message: "Invalid Mongoose ObjectId",
        }).transform((value) => new mongoose.Types.ObjectId(value)),
    ]),
});

export type IDashboard = z.infer<typeof dashboardSchema>;
export type DashboardStats = z.infer<typeof dashboardStatSchema>;
export type RecentTaskSnapshot = z.infer<typeof recentTaskSchema>;
