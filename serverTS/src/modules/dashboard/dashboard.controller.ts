import { Request, Response, NextFunction } from "express";
import { createErrorResponse } from "@/shared/utils/apiResponse.js";

// TODO: get dashboard by id controller
export const getDashboardByID = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error);
    }
}