import { z } from "zod";
import mongoose from "mongoose";

const notificationSchema = z.object({
    type: z.string().min(3).max(250),
    text: z.string().min(3).max(250),
    userId: z.string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: "Invalid Mongoose ObjectId",
        })
        .transform((val) => new mongoose.Types.ObjectId(val))
        .nullable()
        .default(null),
    read: z.boolean().default(false)
})

export type INotification = z.infer<typeof notificationSchema>;