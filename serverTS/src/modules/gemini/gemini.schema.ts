import { z } from "zod";

export const generatePromptSchema = z.object({
    prompt: z
        .string({ error: "A valid string prompt is required in the request body." })
        .trim()
        .min(1, "A valid string prompt is required in the request body."),
}).strict();

export type GeneratePromptInput = z.infer<typeof generatePromptSchema>;
