import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import type { DropResult } from "@hello-pangea/dnd";
import { ChevronDown, Pencil, Plus } from "lucide-react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/features/auth/context/AuthContext";
import { teamApi } from "@/features/teams/api/teamApi";
import type { Team } from "@/features/teams/types/team.types";
import { createSocket, type AppSocket } from "@/lib/socket";
import type { Board, Card } from "../types/kanban.types";
import { kanbanApi } from "../api/kanbanApi";
import KanbanBoardView from "../components/KanbanBoardView";
import type { KanbanBoardViewData } from "../components/KanbanBoardView";
import type { KanbanColumnData } from "../components/KanbanColumn";
import CardDetailsModal from "../components/CardDetailsModal";

type LoadedBoard = Omit<Board, "columns"> & { columns: KanbanColumnData[] };
interface Participant {
  id: string;
  username: string;
}

function entityId(value: string | { _id: string } | null | undefined): string {
  if (typeof value === "string") return value;
  return value?._id ?? "";
}

function apiMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export default function KanbanPage() {
  const { user } = useAuth();
  const [boards, setBoards] = useState<LoadedBoard[]>([]);
  const [selectedBoardId, setSelectedBoardId] = useState("");
  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState("");
  const [newBoardTeamId, setNewBoardTeamId] = useState("");
  const [newColumnTitle, setNewColumnTitle] = useState("");
  const [isAddingColumn, setIsAddingColumn] = useState(false);
  const [isRenamingBoard, setIsRenamingBoard] = useState(false);
  const [boardTitleDraft, setBoardTitleDraft] = useState("");
  const socketRef = useRef<AppSocket | null>(null);

  const board = useMemo(
    () => boards.find((item) => item._id === selectedBoardId) ?? null,
    [boards, selectedBoardId],
  );
  useEffect(() => {
    if (boards.some((item) => item._id === selectedBoardId)) return;
    setSelectedBoardId(boards[0]?._id ?? "");
  }, [boards, selectedBoardId]);
  const ownedTeams = useMemo(
    () => teams.filter((team) => team.owner?._id === user?._id),
    [teams, user?._id],
  );
  const boardTeamId = entityId(board?.team);
  const boardTeam = useMemo(
    () => teams.find((team) => team._id === boardTeamId) ?? null,
    [boardTeamId, teams],
  );
  const isBoardOwner = Boolean(board && entityId(board.owner) === user?._id);
  const isTeamEditor = Boolean(
    boardTeam &&
    (boardTeam.owner?._id === user?._id ||
      boardTeam.members?.some(
        (member) => member.user?._id === user?._id && member.role === "Editor",
      )),
  );
  const canEditBoard = useMemo(
    () => isBoardOwner || isTeamEditor,
    [isBoardOwner, isTeamEditor],
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [boardResponse, teamResponse] = await Promise.all([
          kanbanApi.listBoards(),
          teamApi.list(),
        ]);
        if (!active) return;
        const loadedBoards = (Array.isArray(boardResponse?.items) ? boardResponse.items : []).filter(
          (item): item is Board => Boolean(item && typeof item._id === "string"),
        ).map((item) => ({
          ...item,
          columns: Array.isArray(item.columns)
            ? item.columns.filter((column) => column && typeof column._id === "string").map((column) => ({
                ...column,
                cards: Array.isArray(column.cards)
                  ? column.cards.filter((card): card is Card => Boolean(card && typeof card === "object" && "_id" in card && typeof card._id === "string"))
                  : [],
              }))
            : [],
        }));
        setBoards(loadedBoards);
        setSelectedBoardId((current) =>
          loadedBoards.some((item) => item._id === current)
            ? current
            : loadedBoards[0]?._id ?? "",
        );
        setTeams(teamResponse?.teams ?? []);
      } catch (error) {
        if (active && !isAbortError(error))
          toast.error(apiMessage(error, "Failed to load boards and teams."));
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setBoardTitleDraft(board?.title ?? "");
    setIsRenamingBoard(false);
    setIsAddingColumn(false);
    setNewColumnTitle("");
    setSelectedCard(null);
    setParticipants([]);
  }, [board?._id, board?.title]);

  useEffect(() => {
    if (!board?._id) return;
    const socket = createSocket();
    socketRef.current = socket;
    const boardId = board._id;
    const onPresence = (payload: { users?: Participant[] } | null | undefined) => {
      const unique = new Map<string, Participant>();
      for (const participant of payload?.users ?? [])
        if (participant && typeof participant.id === "string") unique.set(String(participant.id), participant);
      setParticipants([...unique.values()]);
    };
    const onCardMoved = (payload: {
      cardId: string;
      sourceColumnId: string;
      destinationColumnId: string;
      newPosition: number;
    } | null | undefined) => {
      if (!payload || typeof payload.cardId !== "string" ||
          typeof payload.sourceColumnId !== "string" ||
          typeof payload.destinationColumnId !== "string" ||
          !Number.isInteger(payload.newPosition) || payload.newPosition < 0) return;
      const { cardId, sourceColumnId, destinationColumnId, newPosition } = payload;
      setBoards((current) =>
        current.map((item) => {
          if (item._id !== boardId) return item;
          let moved: Card | undefined;
          const columns = item.columns.map((column) => {
            if (
              column._id !== sourceColumnId &&
              column._id !== destinationColumnId
            )
              return column;
            const cards = [...column.cards];
            if (column._id === sourceColumnId) {
              const index = cards.findIndex((card) => card._id === cardId);
              if (index !== -1) [moved] = cards.splice(index, 1);
            }
            return { ...column, cards };
          });
          const destination = columns.find(
            (column) => column._id === destinationColumnId,
          );
          if (moved && destination)
            destination.cards.splice(
              Math.max(0, Math.min(newPosition, destination.cards.length)),
              0,
              moved,
            );
          return { ...item, columns };
        }),
      );
    };
    const joinBoard = () =>
      socket.emit("join_board", boardId, (result) => {
        if (result?.error) toast.error(result.error);
      });
    socket.on("connect", joinBoard);
    socket.on("board_presence", onPresence);
    socket.on("card_moved_sync", onCardMoved);
    if (socket.connected) joinBoard();
    return () => {
      socket.emit("leave_board", boardId);
      socket.off("connect", joinBoard);
      socket.off("board_presence", onPresence);
      socket.off("card_moved_sync", onCardMoved);
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [board?._id]);

  const handleSelectCard = useCallback(
    (card: Card) => setSelectedCard(card),
    [],
  );
  const handleCloseCard = useCallback(() => setSelectedCard(null), []);
  const handleDragEnd = useCallback(
    async (result: DropResult) => {
      if (!board || !canEditBoard) return;
      const { source, destination, draggableId } = result;
      if (
        !destination ||
        (source.droppableId === destination.droppableId &&
          source.index === destination.index)
      )
        return;
      const previousBoard = board;
      const columns = board.columns.map((column) =>
        column._id === source.droppableId ||
        column._id === destination.droppableId
          ? { ...column, cards: [...column.cards] }
          : column,
      );
      const sourceColumn = columns.find(
        (column) => column._id === source.droppableId,
      );
      const destinationColumn = columns.find(
        (column) => column._id === destination.droppableId,
      );
      if (!sourceColumn || !destinationColumn) return;
      const [movedCard] = sourceColumn.cards.splice(source.index, 1);
      if (!movedCard) return;
      destinationColumn.cards.splice(destination.index, 0, movedCard);
      setBoards((current) =>
        current.map((item) =>
          item._id === board._id ? { ...item, columns } : item,
        ),
      );
      const move = {
        boardId: board._id,
        cardId: draggableId,
        sourceColumnId: source.droppableId,
        destinationColumnId: destination.droppableId,
        newPosition: destination.index,
      };
      try {
        await kanbanApi.moveCard({
          cardId: move.cardId,
          sourceColumnId: move.sourceColumnId,
          destinationColumnId: move.destinationColumnId,
          newPosition: move.newPosition,
        });
        socketRef.current?.emit("card_moved", move);
      } catch (error) {
        setBoards((current) =>
          current.map((item) =>
            item._id === previousBoard._id ? previousBoard : item,
          ),
        );
        toast.error(
          `${apiMessage(error, "Network sync failed.")} Reverting card position.`,
        );
      }
    },
    [board, canEditBoard],
  );

  const handleAddCard = useCallback(
    async (columnId: string, title: string): Promise<boolean> => {
      if (!board || !canEditBoard) return false;
      try {
        const response = await kanbanApi.createCard({
          boardId: board._id,
          columnId,
          title,
        });
        const createdCard = response;
        if (!createdCard?._id) throw new Error("The server returned an invalid card.");
        setBoards((current) =>
          current.map((item) =>
            item._id === board._id
              ? {
                  ...item,
                  columns: item.columns.map((column) =>
                    column._id === columnId
                      ? { ...column, cards: [...column.cards, createdCard] }
                      : column,
                  ),
                }
              : item,
          ),
        );
        toast.success("Card created!");
        return true;
      } catch (error) {
        toast.error(apiMessage(error, "Failed to create card."));
        return false;
      }
    },
    [board, canEditBoard],
  );

  const handleCreateBoard = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const title = newBoardTitle.trim();
      if (!title) return;
      try {
        const response = await kanbanApi.createBoard({
          title,
          teamId: newBoardTeamId || undefined,
        });
        if (!response?._id) throw new Error("The server returned an invalid board.");
        const createdBoard: LoadedBoard = { ...response, columns: [] };
        setBoards((current) => [createdBoard, ...current]);
        setSelectedBoardId(createdBoard._id);
        setNewBoardTitle("");
        setNewBoardTeamId("");
        setShowCreateForm(false);
        toast.success("Board created!");
      } catch (error) {
        toast.error(apiMessage(error, "Failed to create board."));
      }
    },
    [newBoardTeamId, newBoardTitle],
  );

  const handleAddColumn = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const title = newColumnTitle.trim();
      if (!board || !canEditBoard || !title) return;
      try {
        const response = await kanbanApi.addColumn(board._id, title);
        const createdColumn = response.column
          ? { ...response.column, cards: [] }
          : undefined;
        if (!createdColumn?._id) throw new Error("The server returned an invalid column.");
        setBoards((current) =>
          current.map((item) =>
            item._id === board._id
              ? { ...item, columns: [...item.columns, createdColumn] }
              : item,
          ),
        );
        setNewColumnTitle("");
        setIsAddingColumn(false);
        toast.success("Column created!");
      } catch (error) {
        toast.error(apiMessage(error, "Failed to add column."));
      }
    },
    [board, canEditBoard, newColumnTitle],
  );

  const handleRenameColumn = useCallback(
    async (columnId: string, title: string): Promise<boolean> => {
      if (!board || !canEditBoard) return false;
      try {
        const response = await kanbanApi.renameColumn(
          board._id,
          columnId,
          title,
        );
        const renamed = response.column
          ? {
              ...response.column,
              cards:
                board.columns.find((column) => column._id === columnId)?.cards ?? [],
            }
          : undefined;
        if (!renamed?._id) throw new Error("The server returned an invalid column.");
        setBoards((current) =>
          current.map((item) =>
            item._id === board._id
              ? {
                  ...item,
                  columns: item.columns.map((column) =>
                    column._id === columnId ? renamed : column,
                  ),
                }
              : item,
          ),
        );
        toast.success("Column renamed.");
        return true;
      } catch (error) {
        toast.error(apiMessage(error, "Failed to rename column."));
        return false;
      }
    },
    [board, canEditBoard],
  );

  const handleRenameBoard = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const title = boardTitleDraft.trim();
      if (!board || !isBoardOwner || !title) return;
      try {
        await kanbanApi.updateBoard(board._id, { title });
        setBoards((current) =>
          current.map((item) =>
            item._id === board._id ? { ...item, title } : item,
          ),
        );
        setIsRenamingBoard(false);
        toast.success("Board renamed.");
      } catch (error) {
        toast.error(apiMessage(error, "Failed to rename board."));
      }
    },
    [board, boardTitleDraft, isBoardOwner],
  );

  const handleShareBoard = useCallback(
    async (event: ChangeEvent<HTMLSelectElement>) => {
      if (!board || !isBoardOwner) return;
      const teamId = event.target.value || null;
      try {
        await kanbanApi.updateBoard(board._id, { teamId });
        setBoards((current) =>
          current.map((item) =>
            item._id === board._id ? { ...item, team: teamId } : item,
          ),
        );
        toast.success(
          teamId ? "Board shared with your team." : "Team access removed.",
        );
      } catch (error) {
        toast.error(apiMessage(error, "Failed to share the board."));
      }
    },
    [board, isBoardOwner],
  );

  const handleCardUpdated = useCallback((updatedCard: Card) => {
    setBoards((current) =>
      current.map((item) =>
        item._id !== updatedCard.boardId
          ? item
          : {
              ...item,
              columns: item.columns.map((column) => ({
                ...column,
                cards: column.cards.map((card) =>
                  card._id === updatedCard._id ? updatedCard : card,
                ),
              })),
            },
      ),
    );
  }, []);
  const handleCardDeleted = useCallback((cardId: string) => {
    setBoards((current) =>
      current.map((item) => ({
        ...item,
        columns: item.columns.map((column) => ({
          ...column,
          cards: column.cards.filter((card) => card._id !== cardId),
        })),
      })),
    );
  }, []);
  const handleCancelAddColumn = useCallback(() => {
    setIsAddingColumn(false);
    setNewColumnTitle("");
  }, []);
  const handleStartAddColumn = useCallback(() => setIsAddingColumn(true), []);
  const handleNewColumnTitleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) =>
      setNewColumnTitle(event.target.value),
    [],
  );
  const handleSelectBoard = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) =>
      setSelectedBoardId(event.target.value),
    [],
  );

  if (isLoading)
    return (
      <div className="flex h-full min-h-0 w-full min-w-0 flex-col gap-5 p-4 sm:p-6" aria-label="Loading boards"><div className="flex flex-wrap items-center gap-3"><span className="h-10 w-24 animate-pulse rounded-lg bg-input" /><span className="h-10 w-64 animate-pulse rounded-lg bg-input" /><span className="h-10 w-28 animate-pulse rounded-lg bg-input" /></div><div className="h-9 w-56 animate-pulse rounded-lg bg-input" /><div className="flex min-h-0 gap-4 overflow-hidden">{[0, 1, 2].map((item) => <div key={item} className="h-96 w-80 shrink-0 animate-pulse rounded-xl border border-divider bg-input" />)}</div></div>
    );
  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <label
            className="text-xs font-medium text-secondary"
            htmlFor="board-picker"
          >
            Board
          </label>
          <select
            id="board-picker"
            value={selectedBoardId}
            onChange={handleSelectBoard}
            disabled={boards.length === 0}
            className="h-10 w-full min-w-0 cursor-pointer appearance-none rounded-lg border border-divider bg-input px-3 pr-9 text-sm text-primary outline-none transition-colors focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/25 sm:w-64"
          >
            {boards.length === 0 && <option value="">No boards yet</option>}
            {boards.map((item) => (
              <option key={item._id} value={item._id}>
                {item.title}
                {entityId(item.owner) !== user?._id ? " (shared)" : ""}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none -ml-9 size-4 text-secondary" />
          <Button onClick={() => setShowCreateForm((visible) => !visible)} className="h-10">
            {!showCreateForm && <Plus aria-hidden="true" />}
            {showCreateForm ? "Cancel" : "New board"}
          </Button>
        </div>
        {board && (
          <div className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-divider bg-input px-3 py-2 text-xs text-secondary">
            <span className="size-1.5 rounded-full bg-brand" />
            <span>{participants.length} in board room</span>
            {participants.length > 0 && (
              <span className="text-[color:var(--accent-text)]">
                ·{" "}
                {participants
                  .map((participant) => participant.username)
                  .join(", ")}
              </span>
            )}
          </div>
        )}
      </div>
      {showCreateForm && (
        <form
          onSubmit={(event) => void handleCreateBoard(event)}
          className="flex flex-col gap-3 rounded-xl border border-divider bg-input p-3 sm:flex-row sm:items-end"
        >
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-secondary">
            Board name
            <TextInput
              value={newBoardTitle}
              onChange={(event) => setNewBoardTitle(event.target.value)}
              placeholder="e.g. Product launch"
              maxLength={80}
              autoFocus
            />
          </label>
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-secondary">
            Share with a team (optional)
            <select
              value={newBoardTeamId}
              onChange={(event) => setNewBoardTeamId(event.target.value)}
              className="w-full rounded-lg border border-divider bg-main px-3 py-2 text-sm text-primary outline-none focus:border-brand"
            >
              <option value="">Keep private</option>
              {ownedTeams.map((team) => (
                <option key={team._id} value={team._id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={!newBoardTitle.trim()}>
            Create board
          </Button>
        </form>
      )}
      {!board ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-divider bg-input/40 px-4 py-12 text-center">
          <span className="mb-4 grid size-12 place-items-center rounded-xl bg-[var(--accent-soft)] text-[color:var(--accent-text)]"><Plus aria-hidden="true" className="size-6" /></span>
          <h2 className="text-lg font-semibold text-primary">
            Create your first board
          </h2>
          <p className="mt-1 max-w-sm text-sm text-secondary">
            Give it a name, add custom columns, and share it with one of your
            teams.
          </p>
          {!showCreateForm && (
            <Button cstyle="mt-4" onClick={() => setShowCreateForm(true)}>
              Create a board
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 border-b border-divider pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              {isRenamingBoard && isBoardOwner ? (
                <form
                  onSubmit={(event) => void handleRenameBoard(event)}
                  className="flex gap-2"
                >
                  <TextInput
                    value={boardTitleDraft}
                    onChange={(event) => setBoardTitleDraft(event.target.value)}
                    maxLength={80}
                    autoFocus
                  />
                  <Button type="submit" disabled={!boardTitleDraft.trim()}>
                    Save
                  </Button>
                  <button
                    type="button"
                    onClick={() => setIsRenamingBoard(false)}
                    className="cursor-pointer text-sm text-secondary hover:text-primary"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h1 className="min-w-0 break-words text-xl font-bold text-primary">
                    {board.title}
                  </h1>
                  {isBoardOwner && (
                    <button
                      type="button"
                      onClick={() => setIsRenamingBoard(true)}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-divider px-2.5 text-xs font-medium text-secondary transition-colors hover:border-brand/40 hover:bg-[var(--accent-soft)] hover:text-[color:var(--accent-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-main"
                    >
                      <Pencil aria-hidden="true" className="size-3.5" /> Rename
                    </button>
                  )}
                </div>
              )}
            </div>
            {isBoardOwner && (
              <label className="flex w-full flex-col gap-1 text-xs font-medium text-secondary sm:w-64">
                Share with a team
                <select
                  value={entityId(board.team)}
                  onChange={(event) => void handleShareBoard(event)}
                  className="h-10 w-full cursor-pointer rounded-lg border border-divider bg-input px-3 text-sm text-primary outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/25"
                >
                  <option value="">Private board</option>
                  {ownedTeams.map((team) => (
                    <option key={team._id} value={team._id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {isBoardOwner && (
            <p className="text-xs text-secondary">
              Team members can access this board. Add or invite members from the{" "}
              <a className="text-[color:var(--accent-text)] hover:underline" href="/team">
                Team page
              </a>
              .
            </p>
          )}
          <KanbanBoardView
            board={board as KanbanBoardViewData}
            canEdit={canEditBoard}
            onDragEnd={(result) => void handleDragEnd(result)}
            onAddCard={handleAddCard}
            onSelectCard={handleSelectCard}
            onRenameColumn={handleRenameColumn}
            isAddingColumn={isAddingColumn}
            newColumnTitle={newColumnTitle}
            onNewColumnTitleChange={handleNewColumnTitleChange}
            onAddColumn={(event) => void handleAddColumn(event)}
            onCancelAddColumn={handleCancelAddColumn}
            onStartAddColumn={handleStartAddColumn}
          />
        </>
      )}
      <CardDetailsModal
        card={selectedCard}
        isOpen={Boolean(selectedCard)}
        onClose={handleCloseCard}
        onCardUpdated={handleCardUpdated}
        onCardDeleted={handleCardDeleted}
        canEdit={canEditBoard}
      />
    </div>
  );
}
