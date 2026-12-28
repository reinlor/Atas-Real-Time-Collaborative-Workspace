import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import * as service from "./kanban.service.js";
import { createBoardSchema, updateBoardSchema, columnSchema, createCardSchema, moveCardSchema, updateCardSchema, boardListQuerySchema } from "./kanban.schema.js";
import { createSuccessResponse, createErrorResponse } from "@/shared/utils/apiResponse.js";

function bad(res: Response, message: string) {
    return res.status(400).json(
        createErrorResponse(400, message
        ));
}

function param(value: string | string[] | undefined) {
    return typeof value === "string" ? value : "";
}

function authUser(req: Request, res: Response): string | null {
    const id = req.user?.id;
    if (!id) {
        res.status(401).json(createErrorResponse(401, "Authentication required")); return null;
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json(createErrorResponse(400, "Invalid user ID format")); return null;
    }
    return id;
}
function validId(res: Response, id: string, label: string) {
    return mongoose.Types.ObjectId.isValid(id) || (bad(res, `Invalid ${label} ID format`), false);
}

export const getBoards = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;

        const q = boardListQuerySchema.safeParse(req.query);

        if (!q.success) return bad(res, q.error.issues[0]?.message ?? "Invalid pagination");

        return res.json(
            createSuccessResponse(
                await service.listBoards(user, q.data.page, q.data.limit)
            )
        );
    } catch (e) {
        next(e);
    }
};

export const createBoard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;

        const parsed = createBoardSchema.safeParse(req.body);
        if (!parsed.success) return bad(res, parsed.error.issues[0]?.message ?? "Invalid board payload");

        return res.status(201).json(createSuccessResponse(await service.createBoard(user, parsed.data)));
    } catch (e) {
        next(e);
    }
};

export const getBoardById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;

        const id = param(req.params.boardId);
        if (!validId(res, id, "board")) return;

        return res.json(createSuccessResponse(await service.findBoard(user, id)));
    }
    catch (e) {
        next(e);
    }
};

export const updateBoard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;

        const id = param(req.params.boardId);
        if (!validId(res, id, "board")) return;

        const parsed = updateBoardSchema.safeParse(req.body);
        if (!parsed.success) return bad(res, parsed.error.issues[0]?.message ?? "Invalid board payload");

        return res.json(createSuccessResponse(await service.updateBoard(user, id, parsed.data)));
    } catch (e) {
        next(e);
    }
};

export const addColumn = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;

        const id = param(req.params.boardId);
        if (!validId(res, id, "board")) return;

        const parsed = columnSchema.safeParse(req.body);
        if (!parsed.success) return bad(res, parsed.error.issues[0]?.message ?? "Column title is required");

        return res.status(201).json(
            createSuccessResponse(
                await service.addColumn(
                    user,
                    id,
                    parsed.data.title
                )));
    } catch (e) {
        next(e);
    }
};

export const renameColumn = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;

        const id = param(req.params.boardId),
            colId = param(req.params.columnId);

        if (!validId(res, id, "board") || !validId(res, colId, "column")) return;
        const parsed = columnSchema.safeParse(req.body);

        if (!parsed.success) return bad(res, parsed.error.issues[0]?.message ?? "Column title is required");

        return res.json(
            createSuccessResponse(
                await service.renameColumn(
                    user, id, colId, parsed.data.title
                )));
    }
    catch (e) {
        next(e);
    }
};

export const deleteBoard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;

        const id = param(req.params.boardId);
        if (!validId(res, id, "board")) return;

        return res.json(createSuccessResponse(await service.deleteBoard(user, id)));
    }
    catch (e) {
        next(e);
    }
};

export const createCard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;
        const parsed = createCardSchema.safeParse(req.body);

        if (!parsed.success) return bad(
            res,
            parsed.error.issues[0]?.message ?? "Invalid card payload"
        );

        return res.status(201).json(
            createSuccessResponse(
                await service.createCard(user, parsed.data)));
    }
    catch (e) {
        next(e);
    }
};

export const moveCard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;
        const parsed = moveCardSchema.safeParse(req.body);

        if (!parsed.success) return bad(
            res,
            parsed.error.issues[0]?.message ?? "Invalid move payload");

        return res.json(
            createSuccessResponse(
                await service.moveCard(user, parsed.data)));
    }
    catch (e) {
        next(e);
    }
};

export const updateCard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;
        const id = param(req.params.cardId);

        if (!validId(res, id, "card")) return;
        const parsed = updateCardSchema.safeParse(req.body);

        if (!parsed.success) return bad(
            res,
            parsed.error.issues[0]?.message ?? "Invalid card payload"
        );

        return res.json(
            createSuccessResponse(
                await service.updateCard(
                    user,
                    id,
                    parsed.data
                )));
    }
    catch (e) {
        next(e);
    }
};

export const deleteCard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = authUser(req, res);
        if (!user) return;

        const id = param(req.params.cardId);
        if (!validId(res, id, "card")) return;

        return res.json(createSuccessResponse(await service.deleteCard(user, id)));
    }
    catch (e) {
        next(e);
    }
};

