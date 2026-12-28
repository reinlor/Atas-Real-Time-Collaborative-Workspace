import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import * as dashboardService from "./dashboard.service.js";
import { createErrorResponse, createSuccessResponse } from "@/shared/utils/apiResponse.js";
import type { DashboardResponseDTO } from "./dashboard.types.js";

export const getDashboardByID = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json(createErrorResponse(401, "Authentication required"));
        }
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json(createErrorResponse(400, "Invalid user ID format"));
        }

        const result = await dashboardService.getDashboardById(userId);
        return res.status(200).json(createSuccessResponse<DashboardResponseDTO>(result));
    } catch (error) {
        next(error);
    }
};
