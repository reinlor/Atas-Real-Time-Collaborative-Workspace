import { z } from 'zod';
import mongoose from 'mongoose';

const activitySchema = z.object({
    userId: z.string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: "Invalid Mongoose ObjectId",
        })
        .transform((val) => new mongoose.Types.ObjectId(val))
        .nullable()
        .default(null),
    actorId: z.string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: "Invalid Mongoose ObjectId",
        })
        .transform((val) => new mongoose.Types.ObjectId(val))
        .nullable()
        .default(null),
    type: z.string().min(3).max(250),
    text: z.string().min(3).max(250),
})

export type IActivity = z.infer<typeof activitySchema>;