import { GoogleGenAI } from '@google/genai';
import { env } from './env.js';
import { logger } from '@/shared/utils/index.js';

const gmLogger = logger.child({ module: 'Gemini' })

export const ai = new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY,
});

let geminiReady = false;
export const isGeminiReady = (): boolean => geminiReady;

export const verifyGeminiReady = async (): Promise<boolean> => {
    try {
        await ai.models.get({ model: env.GEMINI_MODEL });
        geminiReady = true;
        gmLogger.info({ model: env.GEMINI_MODEL }, 'Gemini AI client verified and ready');
        return true;
    } catch (error) {
        geminiReady = false;
        gmLogger.error({ err: error, model: env.GEMINI_MODEL }, 'Gemini AI readiness check failed');
        return false;
    }
};