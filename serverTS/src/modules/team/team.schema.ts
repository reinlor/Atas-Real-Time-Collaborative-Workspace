import { z } from 'zod';
import mongoose from 'mongoose';

const memberObject = z.object({
    user: z.string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: "Invalid Mongoose ObjectId",
        })
        .transform((val) => new mongoose.Types.ObjectId(val))
        .nullable()
        .default(null),
    role: z.enum(['Editor', 'Viewer']).default('Editor')
})

export const teamSchema = z.object({
    name: z.string().min(3).max(50),
    owner: z.string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), {
            message: "Invalid Mongoose ObjectId",
        })
        .transform((val) => new mongoose.Types.ObjectId(val))
        .nullable()
        .default(null),
    members: z.array(memberObject)
})

export type ITeam = z.infer<typeof teamSchema>;