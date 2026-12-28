import type { Request, Response, NextFunction } from "express";
import * as geminiService from "./gemini.service.js";
import { generatePromptSchema } from "./gemini.schema.js";
import {
    createErrorResponse,
    createSuccessResponse,
} from "@/shared/utils/apiResponse.js";
import type { GeneratePromptResponseDTO } from "./gemini.types.js";

export const handlePrompt = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const parsed = generatePromptSchema.safeParse(req.body);
        if (!parsed.success) {
            const message = parsed.error.issues[0]?.message
                ?? "A valid string prompt is required in the request body.";
            return res.status(400).json(createErrorResponse(400, message));
        }

        const result = await geminiService.generatePrompt(parsed.data.prompt);
        return res.status(200).json(
            createSuccessResponse<GeneratePromptResponseDTO>(result),
        );
    } catch (error) {
        next(error);
    }
}
