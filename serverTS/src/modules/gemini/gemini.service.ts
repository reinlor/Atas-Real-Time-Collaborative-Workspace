import { AppError } from "@/middleware/errorHandler.js";
import { logger, sanitizedError } from "@/shared/utils/index.js";
import { generateTextFromGemini } from "./gemini.model.js";
import type { GeneratePromptResponseDTO } from "./gemini.types.js";

const geminiLogger = logger.child({ module: "GeminiService" });

export async function generatePrompt(prompt: string): Promise<GeneratePromptResponseDTO> {
    try {
        const markdown = await generateTextFromGemini(prompt);
        if (!markdown) {
            throw new Error("Gemini returned an empty response");
        }
        return { markdown };
    } catch (error) {
        geminiLogger.error({ err: sanitizedError(error) }, "Failed to generate content from Gemini API");
        throw new AppError("Failed to generate content from Gemini API", 500);
    }
}
