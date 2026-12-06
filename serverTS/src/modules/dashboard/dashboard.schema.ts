import { z } from 'zod';
import mongoose from 'mongoose';

const statSchema = z.object({
    totalTask: z.number().default(0),
    inProgress: z.number().default(0),
    completed: z.number().default(0),
    shared: z.number().default(0),
})

const taskSchema = z.object({
    title: z.string().min(3).max(250),
    status: z.string().min(3).max(250),
    timestamp: z.coerce.date().default(() => new Date())
})

const dashboardSchema = z.object({
    stats: z.object(statSchema),
    recentTask: z.array(taskSchema),
    userId: z.string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: "Invalid Mongoose ObjectId",
        })
        .transform((val) => new mongoose.Types.ObjectId(val))
        .nullable()
        .default(null),
})

export type IDashboard = z.infer<typeof dashboardSchema>;