import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/apiClient";
import { teamApi } from "@/features/teams/api/teamApi";
import { kanbanApi } from "@/features/kanban/api/kanbanApi";
import { activityApi } from "@/features/activity/api/activityApi";
import { notificationApi } from "@/features/notifications/api/notificationApi";

vi.mock("@/lib/apiClient", () => ({
  apiRequest: vi.fn().mockResolvedValue({}),
}));

describe("Phase 3 API helpers", () => {
  beforeEach(() =>
    vi
      .mocked(apiRequest)
      .mockReset()
      .mockResolvedValue({} as never),
  );

  it("uses the team endpoints, methods, and payloads", async () => {
    const members = [{ user: "u1", role: "Editor" as const }];
    await teamApi.list();
    await teamApi.get("t/1");
    await teamApi.create({ name: "Design" });
    await teamApi.update("t1", { members });
    await teamApi.invite("t1", members);
    await teamApi.changeRole("t1", members);
    await teamApi.removeMember("t1", members);
    await teamApi.remove("t1");
    await teamApi.searchMembers("a b");
    expect(vi.mocked(apiRequest).mock.calls).toEqual([
      ["/api/team/get"],
      ["/api/team/get/t/1"],
      ["/api/team/create", { method: "POST", body: { name: "Design" } }],
      ...["update", "update", "update", "update"].map(() => [
        "/api/team/update/t1",
        { method: "PATCH", body: { members } },
      ]),
      ["/api/team/t1", { method: "DELETE" }],
      ["/api/account/search?q=a%20b", { signal: undefined }],
    ]);
  });

  it("uses the kanban endpoints, methods, and payloads", async () => {
    const createdBoard = {
      _id: "b1",
      title: "Roadmap",
      owner: "u1",
      team: null,
      columns: [],
    };
    const createdCard = {
      _id: "c1",
      boardId: "b1",
      columnId: "c1",
      title: "Card",
      description: "",
      position: 0,
      labels: [],
      dueDate: null,
      assignedTo: [],
    };
    vi.mocked(apiRequest)
      .mockResolvedValueOnce({ items: [createdBoard], page: 1, limit: 20, total: 1, totalPages: 1 } as never)
      .mockResolvedValueOnce(createdBoard as never)
      .mockResolvedValueOnce(createdBoard as never)
      .mockResolvedValueOnce({ message: "Board updated", board: createdBoard } as never)
      .mockResolvedValueOnce({ message: "Column created", column: { _id: "col1", title: "Doing", position: 0, cards: [] } } as never)
      .mockResolvedValueOnce({ message: "Column renamed", column: { _id: "col1", title: "Done", position: 0, cards: [] } } as never)
      .mockResolvedValueOnce({ message: "Board deleted" } as never)
      .mockResolvedValueOnce(createdCard as never)
      .mockResolvedValueOnce({ message: "Card moved", card: createdCard } as never)
      .mockResolvedValueOnce({ message: "Card updated", card: createdCard } as never)
      .mockResolvedValueOnce({ message: "Card deleted" } as never);
    const card = {
      boardId: "b1",
      columnId: "c1",
      title: "Card",
      description: "",
    };
    const move = {
      cardId: "c1",
      sourceColumnId: "a",
      destinationColumnId: "b",
      newPosition: 2,
    };
    await kanbanApi.listBoards(2, 5);
    await kanbanApi.getBoard("b1");
    expect(await kanbanApi.createBoard({ title: "Roadmap" })).toEqual(createdBoard);
    await kanbanApi.updateBoard("b1", { title: "Plan" });
    await kanbanApi.addColumn("b1", "Doing");
    await kanbanApi.renameColumn("b1", "c1", "Done");
    await kanbanApi.deleteBoard("b1");
    expect(await kanbanApi.createCard(card)).toEqual(createdCard);
    await kanbanApi.moveCard(move);
    await kanbanApi.updateCard("c1", card);
    await kanbanApi.deleteCard("c1");
    expect(vi.mocked(apiRequest).mock.calls).toEqual([
      ["/api/board/getAll?page=2&limit=5"],
      ["/api/board/get/b1"],
      ["/api/board/create", { method: "POST", body: { title: "Roadmap" } }],
      ["/api/board/update/b1", { method: "PATCH", body: { title: "Plan" } }],
      ["/api/board/b1/columns", { method: "POST", body: { title: "Doing" } }],
      [
        "/api/board/b1/columns/c1",
        { method: "PATCH", body: { title: "Done" } },
      ],
      ["/api/board/delete/b1", { method: "DELETE" }],
      ["/api/card/create", { method: "POST", body: card }],
      ["/api/card/move", { method: "PATCH", body: move }],
      ["/api/card/update/c1", { method: "PATCH", body: card }],
      ["/api/card/delete/c1", { method: "DELETE" }],
    ]);
  });

  it("uses activity and notification endpoints", async () => {
    await activityApi.list(3, 10);
    await notificationApi.list();
    await notificationApi.markRead("n1");
    await notificationApi.markAllRead();
    expect(vi.mocked(apiRequest).mock.calls).toEqual([
      ["/api/activity?page=3&limit=10"],
      ["/api/notification"],
      ["/api/notification/n1/read", { method: "PATCH" }],
      ["/api/notification/read-all", { method: "PATCH" }],
    ]);
  });
});
