import { apiRequest } from "@/lib/apiClient";
import type { Board, BoardList, Card } from "../types/kanban.types";
export const kanbanApi = {
  listBoards: (page?: number, limit?: number) =>
    apiRequest<BoardList>(
      `/api/board/getAll${page ? `?page=${page}&limit=${limit ?? 20}` : ""}`,
    ),
  getBoard: (id: string) => apiRequest<Board>(`/api/board/get/${id}`),
  createBoard: (body: Partial<Board>) =>
    apiRequest<Board, Partial<Board>>("/api/board/create", {
      method: "POST",
      body,
    }),
  updateBoard: (id: string, body: Partial<Board>) =>
    apiRequest<{ message: string; board: Board }, Partial<Board>>(`/api/board/update/${id}`, {
      method: "PATCH",
      body,
    }),
  addColumn: (id: string, title: string) =>
    apiRequest<Board, { title: string }>(`/api/board/${id}/columns`, {
      method: "POST",
      body: { title },
    }),
  renameColumn: (id: string, columnId: string, title: string) =>
    apiRequest<Board, { title: string }>(
      `/api/board/${id}/columns/${columnId}`,
      { method: "PATCH", body: { title } },
    ),
  deleteBoard: (id: string) =>
    apiRequest<{ message: string }>(`/api/board/delete/${id}`, {
      method: "DELETE",
    }),
  createCard: (body: Partial<Card>) =>
    apiRequest<{ card: Card }, Partial<Card>>("/api/card/create", {
      method: "POST",
      body,
    }),
  moveCard: (body: {
    cardId: string;
    sourceColumnId: string;
    destinationColumnId: string;
    newPosition: number;
  }) =>
    apiRequest<Card, typeof body>("/api/card/move", { method: "PATCH", body }),
  updateCard: (id: string, body: Partial<Card>) =>
    apiRequest<{ card: Card }, Partial<Card>>(`/api/card/update/${id}`, {
      method: "PATCH",
      body,
    }),
  deleteCard: (id: string) =>
    apiRequest<{ message: string }>(`/api/card/delete/${id}`, {
      method: "DELETE",
    }),
};
