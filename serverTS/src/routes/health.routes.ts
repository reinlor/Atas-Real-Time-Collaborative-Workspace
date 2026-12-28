import { Router, Request, Response, NextFunction } from "express";
import { isMongoConnected } from "@/config/db.js";
import { isRedisConnected } from "@/config/redis.js";
import { isGeminiReady } from "@/config/gemini.js";
import { createSuccessResponse } from "@/shared/utils/apiResponse.js";
import { AppError } from "../middleware/errorHandler.js";

const router: Router = Router();

interface HealthData {
    status: string;
    uptime: number;
    isDbConnected: boolean;
    isRedisConnected: boolean;
    isGeminiReady: boolean;
    timestamp: string;
}

router.get("/", async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const dbConnected = isMongoConnected();
        const redisConnected = await isRedisConnected();
        const geminiReady = isGeminiReady();

        if (!dbConnected || !redisConnected) {
            throw new AppError("Service Unavailable", 503);
        }

        const payload = createSuccessResponse<HealthData>({
            status: "healthy",
            uptime: process.uptime(),
            isDbConnected: dbConnected,
            isRedisConnected: redisConnected,
            isGeminiReady: geminiReady,
            timestamp: new Date().toISOString(),
        });
        return res.status(200).json(payload);
    } catch (err: unknown) {
        next(err);
    }
});

export default router;