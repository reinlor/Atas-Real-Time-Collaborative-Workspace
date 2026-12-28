import type { HydratedDocument, Model, Types } from "mongoose";

export interface KanbanColumn {
    _id?: Types.ObjectId;
    title: string;
    position: number;
    cards: Types.ObjectId[]
}

export interface IBoard {
    title: string;
    owner: Types.ObjectId;
    team: Types.ObjectId | null;
    columns: KanbanColumn[]
}

export interface ICard {
    boardId: Types.ObjectId;
    columnId: Types.ObjectId;
    title: string;
    description: string;
    position: number;
    labels: string[];
    dueDate: Date | null;
    assignedTo: Types.ObjectId[]
}

export type BoardDocument = HydratedDocument<IBoard>;
export type CardDocument = HydratedDocument<ICard>;
export type BoardModel = Model<IBoard>;
export type CardModel = Model<ICard>;

export interface BoardAccess {
    board: BoardDocument | null;
    canView: boolean;
    anEdit: boolean;
    isOwner: boolean
}

