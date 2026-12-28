import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import express from "express";
import request from "supertest";

const USER = "65f123456789012345678901", BOARD = "65f123456789012345678920", COLUMN = "65f123456789012345678930", CARD = "65f123456789012345678940";
const svc = {
    listBoards: jest.fn<(...args: unknown[]) => Promise<unknown>>(), findBoard: jest.fn<(...args: unknown[]) => Promise<unknown>>(), createBoard: jest.fn<(...args: unknown[]) => Promise<unknown>>(), updateBoard: jest.fn<(...args: unknown[]) => Promise<unknown>>(), addColumn: jest.fn<(...args: unknown[]) => Promise<unknown>>(), renameColumn: jest.fn<(...args: unknown[]) => Promise<unknown>>(), deleteBoard: jest.fn<(...args: unknown[]) => Promise<unknown>>(), createCard: jest.fn<(...args: unknown[]) => Promise<unknown>>(), moveCard: jest.fn<(...args: unknown[]) => Promise<unknown>>(), updateCard: jest.fn<(...args: unknown[]) => Promise<unknown>>(), deleteCard: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};
jest.unstable_mockModule("../../../src/modules/kanban/kanban.service.js", () => svc);
const { boardRouter, cardRouter } = await import("../../../src/modules/kanban/kanban.routes.js");
const { AppError, errorHandler } = await import("../../../src/middleware/errorHandler.js");
const app = express(); app.use(express.json());
app.use((req, _res, next) => { req.user = { id: USER }; next(); });
app.use("/board", boardRouter); app.use("/card", cardRouter); app.use(errorHandler);
const unauthenticatedApp = express(); unauthenticatedApp.use(express.json()); unauthenticatedApp.use("/board", boardRouter); unauthenticatedApp.use(errorHandler);
beforeEach(() => { jest.clearAllMocks(); });

describe("Kanban routes", () => {
    it("lists boards with validated pagination", async () => { svc.listBoards.mockResolvedValueOnce({ items: [], page: 2, limit: 5, total: 0, totalPages: 0 }); const res = await request(app).get("/board/getAll?page=2&limit=5"); expect(svc.listBoards).toHaveBeenCalledWith(USER, 2, 5); expect(res.body).toEqual({ success: true, data: { items: [], page: 2, limit: 5, total: 0, totalPages: 0 } }); });
    it("rejects invalid pagination", async () => { const res = await request(app).get("/board/getAll?limit=101"); expect(res.status).toBe(400); expect(res.body.success).toBe(false); });
    it("gets board detail and returns not found errors", async () => { svc.findBoard.mockResolvedValueOnce({ _id: BOARD }); expect((await request(app).get(`/board/get/${BOARD}`)).body).toEqual({ success: true, data: { _id: BOARD } }); svc.findBoard.mockRejectedValueOnce(new AppError("Board not found", 404)); const res = await request(app).get(`/board/get/${BOARD}`); expect(res.status).toBe(404); expect(res.body.error.code).toBe("NOT_FOUND"); });
    it("creates board and validates required title", async () => { svc.createBoard.mockResolvedValueOnce({ title: "Roadmap" }); expect((await request(app).post("/board/create").send({ title: "Roadmap" })).status).toBe(201); const res = await request(app).post("/board/create").send({}); expect(res.status).toBe(400); expect(res.body.success).toBe(false); });
    it("updates and deletes boards", async () => { svc.updateBoard.mockResolvedValueOnce({ message: "Board updated" }); expect((await request(app).patch(`/board/update/${BOARD}`).send({ title: "New" })).body.success).toBe(true); svc.deleteBoard.mockResolvedValueOnce({ message: "Deleted" }); expect((await request(app).delete(`/board/delete/${BOARD}`)).body.data.message).toBe("Deleted"); });
    it("adds and renames columns", async () => { svc.addColumn.mockResolvedValueOnce({ column: { title: "Doing" } }); expect((await request(app).post(`/board/${BOARD}/columns`).send({ title: "Doing" })).status).toBe(201); svc.renameColumn.mockResolvedValueOnce({ column: { title: "Done" } }); expect((await request(app).patch(`/board/${BOARD}/columns/${COLUMN}`).send({ title: "Done" })).body.data.column.title).toBe("Done"); });
    it("creates, moves, updates, and deletes cards", async () => { svc.createCard.mockResolvedValueOnce({ _id: CARD }); expect((await request(app).post("/card/create").send({ boardId: BOARD, columnId: COLUMN, title: "Ship" })).status).toBe(201); svc.moveCard.mockResolvedValueOnce({ message: "Card moved" }); expect((await request(app).patch("/card/move").send({ cardId: CARD, sourceColumnId: COLUMN, destinationColumnId: COLUMN, newPosition: 0 })).body.success).toBe(true); svc.updateCard.mockResolvedValueOnce({ message: "Card updated" }); expect((await request(app).patch(`/card/update/${CARD}`).send({ title: "Shipped" })).body.success).toBe(true); svc.deleteCard.mockResolvedValueOnce({ message: "Card deleted" }); expect((await request(app).delete(`/card/delete/${CARD}`)).body.data.message).toBe("Card deleted"); });
    it("rejects invalid card payloads and propagates permission errors", async () => { const invalid = await request(app).post("/card/create").send({ title: "Missing fields" }); expect(invalid.status).toBe(400); svc.createCard.mockRejectedValueOnce(new AppError("You do not have permission to edit this board", 403)); const denied = await request(app).post("/card/create").send({ boardId: BOARD, columnId: COLUMN, title: "No access" }); expect(denied.status).toBe(403); expect(denied.body).toEqual({ success: false, error: { code: "FORBIDDEN", message: "You do not have permission to edit this board" } }); });
    it("rejects malformed ids", async () => { const res = await request(app).delete("/board/delete/nope"); expect(res.status).toBe(400); expect(res.body.success).toBe(false); });
    it("returns the standard authentication error envelope", async () => { const res = await request(unauthenticatedApp).get("/board/getAll"); expect(res.status).toBe(401); expect(res.body).toEqual({ success: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } }); });
});

