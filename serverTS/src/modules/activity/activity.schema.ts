import { z } from "zod";
import mongoose from "mongoose";

export const activityObjectIdSchema = z
    .string()
    .refine((value) => mongoose.Types.ObjectId.isValid(value), {
        message: "Invalid Mongoose ObjectId",
    })
    .transform((value) => new mongoose.Types.ObjectId(value));

export const activitySchema = z.object({
    userId: activityObjectIdSchema,
    actorId: activityObjectIdSchema,
    type: z.string().min(3).max(250),
    text: z.string().min(3).max(250),
});

const positiveInteger = (fallback: number, max: number) => z.preprocess(
    (value) => value === undefined ? fallback : typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value,
    z.number().int().min(1).max(max),
);

export const getActivitiesQuerySchema = z.object({
    page: positiveInteger(1, 100000),
    limit: positiveInteger(100, 100),
}).strict();

export type IActivity = z.infer<typeof activitySchema>;
export type GetActivitiesQuery = z.infer<typeof getActivitiesQuerySchema>;
