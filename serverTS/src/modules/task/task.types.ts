import type { HydratedDocument, Model, Types } from "mongoose";
import type { ITask, TaskStatus } from "./task.schema.js";

export interface ITaskTimestamps {
    createdAt: Date;
    updatedAt: Date;
}

export type TaskDocument = HydratedDocument<ITask & ITaskTimestamps>;
export type TaskModel = Model<ITask & ITaskTimestamps>;

export interface TaskPermissions {
    isOwner: boolean;
    canEdit: boolean;
    hasAccess: boolean;
}

export interface CreateTaskDTO {
    _id: Types.ObjectId | string;
    title: string;
    status: TaskStatus;
}

export interface UpdateTaskResponseDTO {
    message: string;
    task: Record<string, unknown>;
}

export interface TaskDetailDTO extends Record<string, unknown> {
    isOwner: boolean;
    canEdit: boolean;
}

export interface DeleteTaskResponseDTO {
    message: string;
}
