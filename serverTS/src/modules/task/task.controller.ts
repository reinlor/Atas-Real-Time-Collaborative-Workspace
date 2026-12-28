import { Request, Response, NextFunction } from "express";
import { createErrorResponse } from "@/shared/utils/apiResponse.js";

// TODO: Create Task Controller
export const createTask = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error);
    }
}

// TODO: Update Task Controller
export const updateTask = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error);
    }
}

// TODO: Get Task Controller
export const getTask = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error);
    }
}

// TODO: Get Task Controller by ID
export const getTaskById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error);
    }
}

// TODO: Delete Task Controller
export const deleteTask = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error);
    }
}