import { z } from "zod";
import mongoose from "mongoose";

export const TASK_STATUSES = ["Pending", "In Progress", "Complete"] as const;
export const TASK_STATUS_FILTERS = ["all", "pending", "in progress", "complete"] as const;
export const TASK_SORT_OPTIONS = ["all", "latest", "oldest"] as const;
export const TASK_SCOPES = ["all", "shared", "local"] as const;

export const objectIdSchema = z
    .string()
    .refine((val) => mongoose.Types.ObjectId.isValid(val), {
        message: "Invalid Mongoose ObjectId",
    });

export const taskSchema = z.object({
    title: z.string().trim().min(1, "Title is required").max(150, "Title must be at most 150 characters"),
    content: z.string().optional(),
    status: z.enum(TASK_STATUSES).default("Pending"),
    createdBy: objectIdSchema.transform((val) => new mongoose.Types.ObjectId(val)),
    team: objectIdSchema
        .transform((val) => new mongoose.Types.ObjectId(val))
        .nullable()
        .default(null),
});

export const createTaskSchema = z.object({
    title: z
        .string({ error: "Title and status should not be empty" })
        .trim()
        .min(1, "Title and status should not be empty")
        .max(150, "Title must be at most 150 characters"),
    content: z.string().optional(),
    status: z.enum(TASK_STATUSES, {
        error: "Title and status should not be empty",
    }),
});

export const updateTaskSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(1, "Title cannot be empty")
            .max(150, "Title must be at most 150 characters")
            .optional(),
        content: z.string().optional(),
        status: z.enum(TASK_STATUSES, {
            error: "Invalid task status",
        }).optional(),
        team: objectIdSchema
            .transform((val) => new mongoose.Types.ObjectId(val))
            .nullable()
            .optional(),
    })
    .strict();

export const getTasksQuerySchema = z.object({
    status: z
        .preprocess(
            (val) => (typeof val === "string" ? val.toLowerCase() : "all"),
            z.enum(TASK_STATUS_FILTERS, { error: "Invalid status filter" }),
        ),
    sort: z
        .preprocess(
            (val) => (typeof val === "string" ? val.toLowerCase() : "latest"),
            z.enum(TASK_SORT_OPTIONS, { error: "Invalid sort option" }),
        ),
    scope: z
        .preprocess(
            (val) => (typeof val === "string" ? val.toLowerCase() : "all"),
            z.enum(TASK_SCOPES, { error: "Invalid task scope" }),
        ),
});

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskStatusFilter = (typeof TASK_STATUS_FILTERS)[number];
export type TaskSortOption = (typeof TASK_SORT_OPTIONS)[number];
export type TaskScope = (typeof TASK_SCOPES)[number];

export type ITask = z.infer<typeof taskSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type GetTasksQueryInput = z.infer<typeof getTasksQuerySchema>;
