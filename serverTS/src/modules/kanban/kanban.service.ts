import mongoose, { type Types } from "mongoose";
import { Board, Card } from "./kanban.model.js";
import { Team } from "@/modules/team/team.model.js";
import { AppError } from "@/middleware/errorHandler.js";
import { transactionRunService, createOrUpdateEmitDashboard, createActivityForUsers, getJson, setJson, deleteKeys, invalidateUserCaches } from "@/shared/services/index.js";
import type { CreateBoardInput, UpdateBoardInput, CreateCardInput, UpdateCardInput, MoveCardInput } from "./kanban.schema.js";
import type { BoardDocument } from "./kanban.types.js";

type BoardLike = { _id: Types.ObjectId | string; owner: Types.ObjectId | string; team?: Types.ObjectId | string | null };
export async function getBoardAccess(boardId: string | Types.ObjectId, userId: string) {
    const board = await Board.findById(boardId);
    if (!board) return {
        board: null,
        canView: false,
        canEdit: false,
        isOwner: false
    };

    const isOwner = board.owner.toString() === userId;
    if (!board.team) return {
        board,
        canView: isOwner,
        canEdit: isOwner,
        isOwner
    };

    const team = await Team.findById(board.team).select("owner members").lean();
    const teamOwner = team?.owner.toString() === userId;
    const member = team?.members.find(m => m.user.toString() === userId);

    return {
        board,
        canView:
            isOwner
            || Boolean(teamOwner)
            || Boolean(member),
        canEdit:
            isOwner
            || Boolean(teamOwner)
            || member?.role === "Editor",
        isOwner
    };
}

export async function getBoardParticipantIds(board: BoardLike): Promise<string[]> {
    const ids = new Set([board.owner.toString()]);
    if (board.team) {
        const team = await Team.findById(board.team).select("owner members.user").lean();
        if (team) {
            ids.add(team.owner.toString());
            team.members.forEach(m => ids.add(m.user.toString()));
        }
    }
    return [...ids];
}

export async function invalidateBoardState(board: BoardLike, extraTeamId?: string | Types.ObjectId | null): Promise<void> {
    const teamIds = [...new Set([
        board.team, extraTeamId].
        filter(Boolean).map(id => id!.toString()))
    ];

    const teams = teamIds.length ? await Team.find({ _id: { $in: teamIds } }).select("owner members.user").lean() : [];
    const users = new Set([
        board.owner.toString()
    ]);

    teams.forEach(t => {
        users.add(t.owner.toString());
        t.members.forEach(m => users.add(m.user.toString()));
    });

    await Promise.all([...users].map(id => invalidateUserCaches(id)));
    await deleteKeys(`board:${board._id}`);
    await deleteKeys([...users].map(id => `boards:${id}`));
}

async function requireEdit(boardId: string | Types.ObjectId, userId: string): Promise<BoardDocument> {
    const access = await getBoardAccess(boardId, userId);
    if (!access.board) throw new AppError("Board not found", 404);
    if (!access.canEdit) throw new AppError("You do not have permission to edit this board", 403);

    return access.board;
}

function findColumn(board: BoardDocument, columnId: string) {
    return board.columns.find(
        column => column._id?.toString() === columnId
    ) as (
        typeof board.columns[number] & { _id: Types.ObjectId }) | undefined;
}

export async function listBoards(userId: string, page: number, limit: number) {
    const ownerId = new mongoose.Types.ObjectId(userId);
    const teams = await Team.find({
        $or: [
            { owner: ownerId },
            { "members.user": ownerId }
        ]
    }).select("_id").lean();

    const filter = {
        $or: [
            { owner: ownerId },
            { team: { $in: teams.map(t => t._id) } }
        ]
    };

    const [items, total] = await Promise.all([
        Board.find(filter).select("-__v").populate({ path: "columns.cards", select: "-__v" }).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        Board.countDocuments(filter),
    ]);

    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}
export async function findBoard(userId: string, boardId: string) {
    const access = await getBoardAccess(boardId, userId);

    if (!access.board) throw new AppError("Board not found", 404);
    if (!access.canView) throw new AppError("You do not have access to this board", 403);

    const cached = await getJson<Record<string, unknown>>(`board:${boardId}`);

    if (cached) return cached;

    const board = await Board.findById(boardId).select("-__v").populate({
        path: "columns.cards",
        select: "-__v"
    }).lean();

    if (!board) throw new AppError("Board not found", 404);
    await setJson(`board:${boardId}`, board, 60);

    return board;
}

export async function createBoard(userId: string, input: CreateBoardInput) {
    if (
        input.teamId && !(await Team.exists({ _id: input.teamId, owner: userId }))
    )
        throw new AppError("Only a team owner can share a board with that team", 403);

    const board = await transactionRunService(async session => {
        const [created] = await Board.create([
            {
                title: input.title,
                owner: userId,
                team: input.teamId ?? null, columns: []
            }
        ], { session });

        await createOrUpdateEmitDashboard({
            userId,
            stats: { inProgress: 0, completed: 0 },
            recentTask: { title: created.title, status: "In Progress" },
            recentActivity: { text: `You created board "${created.title}"` },
            session
        });

        return created;
    });
    await createActivityForUsers({ userIds: await getBoardParticipantIds(board), actorId: userId, type: "board_created", text: `created board "${board.title}"` });
    await invalidateBoardState(board);
    return board;
}

export async function updateBoard(userId: string, boardId: string, input: UpdateBoardInput) {
    const board = await Board.findOne({
        _id: boardId,
        owner: userId
    });

    if (!board) throw new AppError("Board not found or unauthorized", 404);
    const previousTeam = board.team;

    if (
        input.teamId !== undefined && input.teamId && !(await Team.exists({
            _id: input.teamId, owner: userId
        }))
    ) throw new AppError("Only a team owner can share a board with that team", 403);

    if (input.title !== undefined) board.title = input.title;
    if (input.teamId !== undefined) board.team = input.teamId;

    await board.save();
    await invalidateBoardState(board, previousTeam);

    const oldUsers = await getBoardParticipantIds({ ...board.toObject(), team: previousTeam });
    const newUsers = await getBoardParticipantIds(board);
    await createActivityForUsers({ userIds: [...new Set([...oldUsers, ...newUsers])], actorId: userId, type: "board_updated", text: `updated board "${board.title}"${input.teamId !== undefined ? " sharing" : ""}` });

    return { message: "Board updated successfully", board };
}

export async function addColumn(userId: string, boardId: string, title: string) {
    const board = await requireEdit(boardId, userId);
    if (board.columns.length >= 6) throw new AppError("A board cannot have more than 6 columns", 400);

    board.columns.push({
        title,
        position: board.columns.length,
        cards: []
    } as never);
    await board.save();
    await invalidateBoardState(board);

    await createActivityForUsers({
        userIds: await getBoardParticipantIds(board),
        actorId: userId, type: "board_column_added",
        text: `added column "${title}" to board "${board.title}"`
    });

    return {
        message: "Column created successfully",
        column: board.columns.at(-1)
    };
}

export async function renameColumn(userId: string, boardId: string, columnId: string, title: string) {
    const board = await requireEdit(boardId, userId);
    const column = findColumn(board, columnId);
    if (!column) throw new AppError("Column not found", 404);

    const prev = column.title;
    column.title = title;
    await board.save();
    await invalidateBoardState(board);
    await createActivityForUsers({
        userIds: await getBoardParticipantIds(board),
        actorId: userId, type: "board_column_renamed",
        text: `renamed column "${prev}" to "${title}" on board "${board.title}"`
    });

    return {
        message: "Column renamed successfully",
        column
    };
}
export async function deleteBoard(userId: string, boardId: string) {
    const board = await Board.findOne({ _id: boardId, owner: userId });
    if (!board) throw new AppError("Board not found or unauthorized", 404);

    await transactionRunService(
        async session => {
            await Card.deleteMany({ boardId }, { session });
            await Board.findByIdAndDelete(boardId, { session });
        });

    await invalidateBoardState(board);

    return {
        message: "Board and all associated cards deleted successfully"
    };
}

export async function createCard(userId: string, input: CreateCardInput) {
    const board = await requireEdit(input.boardId, userId);
    const col = findColumn(board, input.columnId);

    if (!col) throw new AppError("Column not found", 404);
    const card = await transactionRunService(
        async session => {
            const [created] = await Card.create([{
                boardId: input.boardId,
                columnId: input.columnId,
                title: input.title,
                description: input.description ?? "", position: col.cards.length
            }], { session });

            col.cards.push(created._id);
            await board.save({ session });
            await createOrUpdateEmitDashboard({
                userId,
                stats: { inProgress: 1 },
                recentTask: {
                    title: created.title,
                    status: "In Progress"
                },
                session
            });

            return created;
        });

    await invalidateBoardState(board);
    await createActivityForUsers({
        userIds: await getBoardParticipantIds(board),
        actorId: userId,
        type: "board_card_added",
        text: `added card "${card.title}" to board "${board.title}"`
    });

    return card;
}

export async function moveCard(userId: string, input: MoveCardInput) {
    const card = await Card.findById(input.cardId);
    if (!card) throw new AppError("Card not found", 404);

    const board = await requireEdit(card.boardId, userId);
    const source = findColumn(board, input.sourceColumnId);
    const dest = findColumn(board, input.destinationColumnId);

    if (!source || !dest) throw new AppError("Source or destination column not found", 404);
    if (card.columnId.toString() !== input.sourceColumnId) throw new AppError("Card is no longer in the source column", 409);

    const max = dest.cards.length - (source._id?.toString() === dest._id?.toString() ? 1 : 0);
    if (input.newPosition > max) throw new AppError("Invalid card position", 400);
    const sourceIndex = source.cards.findIndex(id => id.toString() === card._id.toString());
    if (sourceIndex >= 0) source.cards.splice(sourceIndex, 1);
    dest.cards.splice(input.newPosition, 0, card._id); card.columnId = dest._id; card.position = input.newPosition;
    await transactionRunService(
        async session => {
            await card.save({ session });
            await board.save({ session });
            const fromDone = source.title.toLowerCase() === "done",
                toDone = dest.title.toLowerCase() === "done";

            if (fromDone !== toDone) await createOrUpdateEmitDashboard({
                userId,
                stats: toDone ? { completed: 1, inProgress: -1 } : { completed: -1, inProgress: 1 },
                session
            });
        });

    await invalidateBoardState(board);
    await createActivityForUsers({
        userIds: await getBoardParticipantIds(board),
        actorId: userId, type: "board_card_moved",
        text: `moved card "${card.title}" on board "${board.title}"`
    });

    return {
        message: "Card moved successfully",
        card
    };
}

export async function updateCard(userId: string, cardId: string, input: UpdateCardInput) {
    const card = await Card.findById(cardId);
    if (!card) throw new AppError("Card not found", 404);

    const board = await requireEdit(card.boardId, userId);
    Object.assign(card, input);
    await card.save(); await invalidateBoardState(board);

    await createActivityForUsers({
        userIds: await getBoardParticipantIds(board),
        actorId: userId, type: "board_updated",
        text: `updated card "${card.title}" on board "${board.title}"`
    });

    return {
        message: "Card updated successfully",
        card
    };
}

export async function deleteCard(userId: string, cardId: string) {
    const card = await Card.findById(cardId);
    if (!card) throw new AppError("Card not found", 404);

    const board = await requireEdit(card.boardId, userId);
    await transactionRunService(
        async session => {
            await Board.updateOne({
                _id: card.boardId,
                "columns._id": card.columnId
            }, {
                $pull: { "columns.$.cards": cardId }
            }, { session });
            await Card.findByIdAndDelete(cardId, { session });
        });
    await invalidateBoardState(board);
    await createActivityForUsers({
        userIds: await getBoardParticipantIds(board),
        actorId: userId,
        type: "board_updated",
        text: `deleted card "${card.title}" from board "${board.title}"`
    }
    );

    return { message: "Card deleted successfully" };
}

