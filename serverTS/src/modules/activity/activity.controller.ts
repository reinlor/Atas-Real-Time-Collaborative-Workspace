import { Request, Response, NextFunction } from "express";
import { createErrorResponse } from "@/shared/utils/apiResponse.js";

// TODO: get activities controller
export const getActivities = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error)
    }
}