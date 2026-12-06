import { Request, Response, NextFunction } from "express";

// TODO: get notification controller
const getNotification = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json({ message: "Not Implemented" })
    } catch (error) {
        next(error)
    }
}

// TODO: mark as read controller
const markAsRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json({ message: "Not Implemented" })
    } catch (error) {
        next(error)
    }
}

// TODO: mark all as read controller
const markAllAsRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json({ message: "Not Implemented" })
    } catch (error) {
        next(error)
    }
}