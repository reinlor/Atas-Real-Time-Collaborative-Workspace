import { z } from "zod";
import mongoose from "mongoose";

export const taskSchema = z.object({
    title: z.string().min(5).max(150),
    content: z.string(),
    status: z.enum(['Pending', 'In Progress', 'Complete']).default('Pending'),
    team: z.string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: "Invalid Mongoose ObjectId",
        })
        .transform((val) => new mongoose.Types.ObjectId(val))
        .nullable()
        .default(null),
});

export type ITask = z.infer<typeof taskSchema>;