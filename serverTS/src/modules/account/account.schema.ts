import { z } from "zod";

export const accountZodSchema = z.object({
    username: z.string().min(3).max(20),
    password: z.string().min(8),
    email: z.email(),
    isVerified: z.boolean().default(false),
})

export type IUser = z.infer<typeof accountZodSchema>;


