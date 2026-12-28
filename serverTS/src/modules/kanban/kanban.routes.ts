import { Router } from "express";
import * as kanban from "./kanban.controller.js";
export const boardRouter: Router = Router();

// Boards
boardRouter.get("/getAll", kanban.getBoards);
boardRouter.get("/get/:boardId", kanban.getBoardById);

boardRouter.post("/create", kanban.createBoard);
boardRouter.patch("/update/:boardId", kanban.updateBoard);
boardRouter.post("/:boardId/columns", kanban.addColumn);
boardRouter.patch("/:boardId/columns/:columnId", kanban.renameColumn);
boardRouter.delete("/delete/:boardId", kanban.deleteBoard);

// Cards
export const cardRouter: Router = Router();
cardRouter.post("/create", kanban.createCard);
cardRouter.patch("/move", kanban.moveCard);
cardRouter.patch("/update/:cardId", kanban.updateCard);
cardRouter.delete("/delete/:cardId", kanban.deleteCard);

