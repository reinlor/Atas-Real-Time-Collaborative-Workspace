import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import * as taskService from "./task.service.js";
import {
    createTaskSchema,
    updateTaskSchema,
    getTasksQuerySchema,
} from "./task.schema.js";
import {
    createSuccessResponse,
    createErrorResponse,
} from "@/shared/utils/apiResponse.js";
import type {
    CreateTaskDTO,
    UpdateTaskResponseDTO,
    TaskDetailDTO,
    DeleteTaskResponseDTO,
} from "./task.types.js";

function extractSingleParam(param: string | string[] | undefined): string {
    return typeof param === "string" ? param : "";
}

// Controller to create a task
export const createTask = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }

        const parsed = createTaskSchema.safeParse(req.body);
        if (!parsed.success) {
            const message =
                parsed.error.issues[0]?.message ?? "Title and status should not be empty";
            return res.status(400).json(createErrorResponse(400, message));
        }

        const created = await taskService.createTask(userId, parsed.data);
        return res.status(201).json(createSuccessResponse<CreateTaskDTO>(created));
    } catch (error) {
        next(error);
    }
};

// Controller to update a task
export const updateTask = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        const taskId = extractSingleParam(req.params.id);
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }
        if (!mongoose.Types.ObjectId.isValid(taskId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid task ID format"));
        }

        const parsed = updateTaskSchema.safeParse(req.body);
        if (!parsed.success) {
            const message = parsed.error.issues[0]?.message ?? "Invalid task update payload";
            return res.status(400).json(createErrorResponse(400, message));
        }

        const updated = await taskService.updateTask(userId, taskId, parsed.data);
        return res.status(200).json(createSuccessResponse<UpdateTaskResponseDTO>(updated));
    } catch (error) {
        next(error);
    }
};

// Controller to get tasks for the authenticated user
export const getTask = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }

        const parsed = getTasksQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            const message = parsed.error.issues[0]?.message ?? "Invalid query parameters";
            return res.status(400).json(createErrorResponse(400, message));
        }

        const tasks = await taskService.getTasks(userId, parsed.data);
        return res.status(200).json(createSuccessResponse<unknown[]>(tasks));
    } catch (error) {
        next(error);
    }
};

// Controller to get a single task by ID
export const getTaskById = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        const taskId = extractSingleParam(req.params.id);
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }
        if (!mongoose.Types.ObjectId.isValid(taskId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid task ID format"));
        }

        const task = await taskService.getTaskById(userId, taskId);
        return res.status(200).json(createSuccessResponse<TaskDetailDTO>(task));
    } catch (error) {
        next(error);
    }
};

// Controller to delete a task
export const deleteTask = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        const taskId = extractSingleParam(req.params.id);
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }
        if (!mongoose.Types.ObjectId.isValid(taskId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid task ID format"));
        }

        const result = await taskService.deleteTask(userId, taskId);
        return res.status(200).json(createSuccessResponse<DeleteTaskResponseDTO>(result));
    } catch (error) {
        next(error);
    }
};
