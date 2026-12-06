import { Request, Response, NextFunction } from "express";

// TODO: get dashboard by id controller
export const getDashboardByID = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json({ message: "Not Implemented" });
    } catch (error) {
        next(error);
    }
}