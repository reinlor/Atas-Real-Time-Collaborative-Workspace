import { apiRequest } from "@/lib/apiClient";
import type { Board, BoardList, BoardColumn, Card } from "../types/kanban.types";

type ColumnResponse = { message: string; column: BoardColumn };
type CardResponse = { message: string; card: Card };
export const kanbanApi = {
  listBoards: (page?: number, limit?: number) =>
    apiRequest<BoardList>(
      `/api/board/getAll${page ? `?page=${page}&limit=${limit ?? 20}` : ""}`,
    ),
  getBoard: (id: string) => apiRequest<Board>(`/api/board/get/${id}`),
  createBoard: (body: { title: string; teamId?: string | null }) =>
    apiRequest<Board, typeof body>("/api/board/create", {
      method: "POST",
      body,
    }),
  updateBoard: (id: string, body: { title?: string; teamId?: string | null }) =>
    apiRequest<{ message: string; board: Board }, typeof body>(`/api/board/update/${id}`, {
      method: "PATCH",
      body,
    }),
  addColumn: (id: string, title: string) =>
    apiRequest<ColumnResponse, { title: string }>(`/api/board/${id}/columns`, {
      method: "POST",
      body: { title },
    }),
  renameColumn: (id: string, columnId: string, title: string) =>
    apiRequest<ColumnResponse, { title: string }>(
      `/api/board/${id}/columns/${columnId}`,
      { method: "PATCH", body: { title } },
    ),
  deleteBoard: (id: string) =>
    apiRequest<{ message: string }>(`/api/board/delete/${id}`, {
      method: "DELETE",
    }),
  createCard: (body: { boardId: string; columnId: string; title: string; description?: string }) =>
    apiRequest<Card, typeof body>("/api/card/create", {
      method: "POST",
      body,
    }),
  moveCard: (body: {
    cardId: string;
    sourceColumnId: string;
    destinationColumnId: string;
    newPosition: number;
  }) =>
    apiRequest<CardResponse, typeof body>("/api/card/move", { method: "PATCH", body }),
  updateCard: (id: string, body: Partial<Pick<Card, "title" | "description" | "dueDate" | "assignedTo">>) =>
    apiRequest<CardResponse, typeof body>(`/api/card/update/${id}`, {
      method: "PATCH",
      body,
    }),
  deleteCard: (id: string) =>
    apiRequest<{ message: string }>(`/api/card/delete/${id}`, {
      method: "DELETE",
    }),
};
