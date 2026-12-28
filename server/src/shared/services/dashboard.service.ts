import type { ClientSession, Types } from "mongoose";
import { Dashboard } from "@/modules/dashboard/dashboard.model.js";
import { logger, sanitizedError } from "@/shared/utils/index.js";
import { invalidateUserCaches } from "./cache.service.js";

const dashboardLogger = logger.child({ module: "DashboardService" });

export interface DashboardStatsDelta {
    inProgress?: number;
    completed?: number;
    shared?: number;
}

export interface DashboardRecentTaskInput {
    title?: string;
    status?: string;
}

export interface DashboardUpdateInput {
    userId: Types.ObjectId | string;
    stats?: DashboardStatsDelta;
    recentTask?: DashboardRecentTaskInput;
    recentActivity?: { text?: string };
    session?: ClientSession | null;
}

export async function createOrUpdateEmitDashboard({
    userId,
    stats = {},
    recentTask = {},
    session = null,
}: DashboardUpdateInput) {
    try {
        const { inProgress = 0, completed = 0, shared = 0 } = stats;
        const { title, status } = recentTask;

        const pipeline = [
            {
                $set: {
                    "stats.inProgress": {
                        $max: [0, { $add: [{ $ifNull: ["$stats.inProgress", 0] }, inProgress] }],
                    },
                    "stats.completed": {
                        $max: [0, { $add: [{ $ifNull: ["$stats.completed", 0] }, completed] }],
                    },
                    "stats.shared": {
                        $max: [0, { $add: [{ $ifNull: ["$stats.shared", 0] }, shared] }],
                    },
                },
            },
            {
                $set: {
                    "stats.totalTask": {
                        $add: [
                            "$stats.inProgress",
                            "$stats.completed",
                            "$stats.shared",
                        ],
                    },
                },
            },
        ];

        const queryOptions = {
            returnDocument: "after" as const,
            upsert: true,
            runValidators: true,
            updatePipeline: true,
            ...(session ? { session } : {}),
        };

        let dash = await Dashboard.findOneAndUpdate(
            { userId },
            pipeline,
            queryOptions,
        );

        if (title && status) {
            dash = await Dashboard.findOneAndUpdate(
                { userId },
                {
                    $push: {
                        recentTask: {
                            $each: [{ title, status, timestamp: new Date() }],
                            $position: 0,
                            $slice: 10,
                        },
                    },
                },
                {
                    returnDocument: "after" as const,
                    ...(session ? { session } : {}),
                },
            );
        }

        await invalidateUserCaches(userId);

        return dash;
    } catch (error) {
        dashboardLogger.error(
            { err: sanitizedError(error), userId: userId.toString() },
            "Failed to update/emit dashboard",
        );
        throw error;
    }
}
