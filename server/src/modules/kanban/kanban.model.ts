import mongoose, { Schema, model } from "mongoose";
import type { IBoard, ICard, KanbanColumn } from "./kanban.types.js";

const columnSchema = new Schema<KanbanColumn>({
    title: { type: String, required: true, trim: true, maxlength: 120 },
    position: { type: Number, required: true, min: 0 },
    cards: [{ type: Schema.Types.ObjectId, ref: "Card" }],
});
const boardSchema = new Schema<IBoard>({
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    owner: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    team: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    columns: { type: [columnSchema], default: [], validate: { validator: (v: KanbanColumn[]) => v.length <= 6, message: "A board cannot have more than 6 columns" } },
}, { timestamps: true, strict: true, strictQuery: true, optimisticConcurrency: true });
boardSchema.index({ owner: 1, updatedAt: -1 }, { name: "idx_board_owner_updated_at" });
boardSchema.index({ team: 1, updatedAt: -1 }, { name: "idx_board_team_updated_at", partialFilterExpression: { team: { $type: "objectId" } } });

const cardSchema = new Schema<ICard>({
    boardId: {
        type: Schema.Types.ObjectId,
        ref: "Board",
        required: true
    },
    columnId: {
        type: Schema.Types.ObjectId,
        required: true
    },
    title: {
        type: String,
        required: [true, "Card title is required"],
        trim: true, minlength: 1, maxlength: 120
    },
    description: {
        type: String, default: "", maxlength: 10000
    },
    position: {
        type: Number,
        required: true,
        default: 0,
        min: 0
    },
    labels: {
        type: [String],
        default: []
    },
    dueDate: {
        type: Date,
        default: null
    },
    assignedTo: [
        {
            type: Schema.Types.ObjectId,
            ref: "Account"
        }
    ],
}, { timestamps: true, strict: true, strictQuery: true, optimisticConcurrency: true });

cardSchema.index({
    boardId: 1,
    columnId: 1,
    position: 1
},
    { name: "idx_card_board_column_position" });
cardSchema.index(
    { dueDate: 1 },
    {
        name: "idx_card_due_date",
        partialFilterExpression: {
            dueDate: { $type: "date" }
        }
    });
cardSchema.index({
    assignedTo: 1,
    dueDate: 1
}, {
    name: "idx_card_assignee_due_date",
    partialFilterExpression: {
        dueDate: { $type: "date" }
    }
});

export const Board = mongoose.models.Board ?? model<IBoard>("Board", boardSchema);
export const Card = mongoose.models.Card ?? model<ICard>("Card", cardSchema);

