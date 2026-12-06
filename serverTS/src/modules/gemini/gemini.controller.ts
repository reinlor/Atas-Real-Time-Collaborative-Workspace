import { Request, Response, NextFunction } from "express"

export const handlePrompt = async (req: Request, res: Response, next: NextFunction) => {
    try {
        res.status(501).json({ message: "Not Implemented!" })
    } catch (error) {
        next(error)
    }
}