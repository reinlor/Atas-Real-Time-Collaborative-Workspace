import { Request, Response, NextFunction } from "express";
import { createErrorResponse } from "@/shared/utils/apiResponse.js";

// TODO: Create team controller
export const createTeam = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error)
    }
} 

// TODO: Update team controller
export const updateTeam = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error)
    }
}

// TODO: Find team controller
export const findTeamById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error)
    }
}

// TODO: Fetch team controller
export const findTeam = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error)
    }
}

// TODO: Delete team controller
export const deleteTeam = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json(createErrorResponse(501, "Not Implemented"));
    } catch (error) {
        next(error)
    }
} 