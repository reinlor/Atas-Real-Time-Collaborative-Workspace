import { z } from "zod";
import mongoose from "mongoose";

export const kanbanObjectIdSchema = z.string().refine(mongoose.Types.ObjectId.isValid, "Invalid Mongoose ObjectId");
const titleSchema = z.string().trim().min(1, "Title is required").max(120, "Title must be at most 120 characters");

export const createBoardSchema = z.object({
    title: titleSchema,
    teamId: kanbanObjectIdSchema.nullable().optional()
}).strict();

export const updateBoardSchema = z.object({
    title: titleSchema.optional(),
    teamId: kanbanObjectIdSchema.nullable().optional()
}).strict().refine(
    v => v.title !== undefined || v.teamId !== undefined, "At least one field must be provided"
);

export const columnSchema = z.object({
    title: titleSchema
}).strict();

export const createCardSchema = z.object({
    boardId: kanbanObjectIdSchema,
    columnId: kanbanObjectIdSchema,
    title: titleSchema,
    description: z.string().optional()
}).strict();

export const moveCardSchema = z.object({
    cardId: kanbanObjectIdSchema,
    sourceColumnId: kanbanObjectIdSchema,
    destinationColumnId: kanbanObjectIdSchema,
    newPosition: z.number().int().min(0)
}).strict();

export const updateCardSchema = z.object({
    title: titleSchema.optional(),
    description: z.string().optional(),
    dueDate: z.preprocess(value => value === null ? null : value, z.coerce.date().nullable()).optional(),
    assignedTo: z.array(kanbanObjectIdSchema).optional()
}).strict().refine(v => Object.keys(v).length > 0, "At least one field must be provided");

export const boardListQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20)
});

export type CreateBoardInput = z.infer<typeof createBoardSchema>;
export type UpdateBoardInput = z.infer<typeof updateBoardSchema>;
export type CreateCardInput = z.infer<typeof createCardSchema>;
export type UpdateCardInput = z.infer<typeof updateCardSchema>;
export type MoveCardInput = z.infer<typeof moveCardSchema>;

