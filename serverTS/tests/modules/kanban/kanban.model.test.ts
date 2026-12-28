import { describe, expect, it } from "@jest/globals";
import { Board, Card } from "../../../src/modules/kanban/kanban.model.js";

const ID = "65f123456789012345678901";
describe("Kanban models", () => {
    it("enforces bounded board columns, timestamps and defaults", async () => {
        const board = new Board({ title: "  Roadmap ", owner: ID });
        expect(board.title).toBe("Roadmap");
        expect(board.team).toBeNull();
        expect(board.columns).toHaveLength(0);
        expect(Board.schema.get("timestamps")).toBe(true);
        board.columns = Array.from({ length: 7 }, (_, i) => ({ title: `Column ${i}`, position: i, cards: [] })) as never;
        await expect(board.validate()).rejects.toMatchObject({ errors: { columns: expect.anything() } });
    });
    it("defines the ESR indexes without duplicating the board owner/team access paths", () => {
        const names = new Set(Board.schema.indexes().map(([, opts]) => opts?.name));
        expect(names).toEqual(new Set(["idx_board_owner_updated_at", "idx_board_team_updated_at"]));
        const cardIndexes = new Map(Card.schema.indexes().map(([fields, opts]) => [opts?.name, fields]));
        expect(cardIndexes.get("idx_card_board_column_position")).toEqual({ boardId: 1, columnId: 1, position: 1 });
        expect(cardIndexes.get("idx_card_assignee_due_date")).toEqual({ assignedTo: 1, dueDate: 1 });
    });
    it("requires card board, column and title", async () => {
        await expect(new Card({}).validate()).rejects.toMatchObject({ errors: { boardId: expect.anything(), columnId: expect.anything(), title: expect.anything() } });
    });
});

