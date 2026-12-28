export interface BoardColumn {
  _id: string;
  title: string;
  position: number;
  // Board reads populate this array; mutations can return stored card IDs.
  cards: Array<Card | string>;
}
export interface Board {
  _id: string;
  title: string;
  owner: string;
  team: string | null;
  columns: BoardColumn[];
}
export interface Card {
  _id: string;
  boardId: string;
  columnId: string;
  title: string;
  description: string;
  position: number;
  labels: string[];
  dueDate: string | null;
  assignedTo: string[];
}
export interface PageInfo {
  page: number;
  limit: number;
  count: number;
  hasMore: boolean;
}
export interface BoardList {
  items: Board[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface CardMove {
  cardId: string;
  boardId: string;
  sourceColumnId: string;
  destinationColumnId: string;
  newPosition: number;
}
