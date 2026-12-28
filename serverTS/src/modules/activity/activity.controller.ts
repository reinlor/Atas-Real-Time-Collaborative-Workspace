import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import * as activityService from "./activity.service.js";
import { getActivitiesQuerySchema } from "./activity.schema.js";
import { createErrorResponse, createSuccessResponse } from "@/shared/utils/apiResponse.js";
import type { ActivityListDTO } from "./activity.types.js";

export const getActivities = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json(createErrorResponse(401, "Authentication required"));
        }
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json(createErrorResponse(400, "Invalid user ID format"));
        }

        const parsed = getActivitiesQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            return res.status(400).json(createErrorResponse(
                400,
                parsed.error.issues[0]?.message ?? "Invalid pagination",
            ));
        }

        const result = await activityService.getActivities(userId, parsed.data);
        return res.status(200).json(createSuccessResponse<ActivityListDTO>(result));
    } catch (error) {
        next(error);
    }
};
