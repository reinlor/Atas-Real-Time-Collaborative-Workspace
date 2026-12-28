import type { Types } from "mongoose";
import type { DashboardStats, RecentTaskSnapshot } from "./dashboard.schema.js";

export interface DashboardDocumentShape {
    stats: DashboardStats;
    recentTask: RecentTaskSnapshot[];
    userId: Types.ObjectId;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface DashboardActivityDTO {
    _id: Types.ObjectId | string;
    userId: Types.ObjectId | string;
    actorId: { _id: Types.ObjectId | string; username: string } | Types.ObjectId | string;
    type: string;
    text: string;
    createdAt: Date | string;
}

export interface DashboardTaskDTO {
    _id: Types.ObjectId | string;
    title: string;
    content?: string;
    status: string;
    createdBy: Types.ObjectId | string;
    team?: Types.ObjectId | string | null;
    createdAt?: Date | string;
    updatedAt?: Date | string;
}

export interface DashboardDTO {
    stats: DashboardStats;
    recentTask: RecentTaskSnapshot[];
    userId?: Types.ObjectId | string;
    createdAt?: Date | string;
    updatedAt?: Date | string;
    recentActivity: DashboardActivityDTO[];
}

export interface DashboardResponseDTO {
    dashboardData: DashboardDTO;
    taskData: DashboardTaskDTO[];
}
