import { describe, expect, it } from "@jest/globals";
import { createBoardSchema, updateBoardSchema, createCardSchema, moveCardSchema, updateCardSchema, boardListQuerySchema } from "../../../src/modules/kanban/kanban.schema.js";

const ID = "65f123456789012345678901";
describe("Kanban schemas", () => {
    it("trims board titles and accepts optional nullable team sharing", () => {
        expect(createBoardSchema.parse({ title: "  Planning  " })).toEqual({ title: "Planning" });
        expect(createBoardSchema.safeParse({ title: " " }).success).toBe(false);
        expect(updateBoardSchema.safeParse({}).success).toBe(false);
        expect(updateBoardSchema.parse({ teamId: null })).toEqual({ teamId: null });
    });
    it("validates card ids, move positions and update payloads", () => {
        expect(createCardSchema.safeParse({ boardId: ID, columnId: ID, title: "Card" }).success).toBe(true);
        expect(createCardSchema.safeParse({ boardId: "bad", columnId: ID, title: "Card" }).success).toBe(false);
        expect(moveCardSchema.safeParse({ cardId: ID, sourceColumnId: ID, destinationColumnId: ID, newPosition: -1 }).success).toBe(false);
        expect(updateCardSchema.safeParse({}).success).toBe(false);
        expect(updateCardSchema.parse({ dueDate: null }).dueDate).toBeNull();
    });
    it("bounds list pagination", () => {
        expect(boardListQuerySchema.parse({ page: "2", limit: "10" })).toEqual({ page: 2, limit: 10 });
        expect(boardListQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
    });
});

