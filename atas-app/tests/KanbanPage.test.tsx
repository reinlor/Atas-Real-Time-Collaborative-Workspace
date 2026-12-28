import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import KanbanPage from "@/features/kanban/pages/KanbanPage";
import { kanbanApi } from "@/features/kanban/api/kanbanApi";
import { teamApi } from "@/features/teams/api/teamApi";
import { createSocket } from "@/lib/socket";
import { useAuth } from "@/features/auth/context/AuthContext";

vi.mock("@/features/kanban/api/kanbanApi", () => ({
  kanbanApi: {
    listBoards: vi.fn(),
    updateCard: vi.fn(),
    deleteCard: vi.fn(),
    moveCard: vi.fn(),
    createCard: vi.fn(),
  },
}));
vi.mock("@/features/teams/api/teamApi", () => ({ teamApi: { list: vi.fn() } }));
vi.mock("@/lib/socket", () => ({ createSocket: vi.fn() }));
vi.mock("@/features/auth/context/AuthContext", () => ({ useAuth: vi.fn() }));

const user = { _id: "me", username: "Owner", email: "o@example.test" };
const card = {
  _id: "c1",
  boardId: "b1",
  columnId: "col1",
  title: "Draft",
  description: "**bold note**",
  position: 0,
  labels: [],
  dueDate: null,
  assignedTo: [],
};
const board = {
  _id: "b1",
  title: "Launch",
  owner: "me",
  team: null,
  columns: [{ _id: "col1", title: "Todo", position: 0, cards: [card] }],
};
const socket = {
  connected: false,
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  connect: vi.fn(),
  disconnect: vi.fn(),
};

describe("KanbanPage", () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute("open");
    };
  });
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({ user } as never);
    vi.mocked(kanbanApi.listBoards)
      .mockReset()
      .mockResolvedValue({
        items: [board],
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      } as never);
    vi.mocked(teamApi.list)
      .mockReset()
      .mockResolvedValue({ teams: [] } as never);
    vi.mocked(kanbanApi.updateCard)
      .mockReset()
      .mockResolvedValue({ card: { ...card, title: "Revised" } });
    vi.mocked(kanbanApi.deleteCard)
      .mockReset()
      .mockResolvedValue({ message: "ok" });
    vi.mocked(createSocket)
      .mockReset()
      .mockReturnValue(socket as never);
    for (const method of [
      socket.on,
      socket.off,
      socket.emit,
      socket.connect,
      socket.disconnect,
    ])
      vi.mocked(method).mockReset();
  });

  it("loads and selects boards, allowing owner actions", async () => {
    const userEventSetup = userEvent.setup();
    vi.mocked(kanbanApi.listBoards).mockResolvedValue({
      items: [board, { ...board, _id: "b2", title: "Archive" }],
      page: 1,
      limit: 20,
      total: 2,
      totalPages: 1,
    } as never);
    render(<KanbanPage />);
    expect(
      await screen.findByRole("heading", { name: "Launch" }),
    ).toBeInTheDocument();
    await userEventSetup.selectOptions(screen.getByLabelText("Board"), "b2");
    expect(
      await screen.findByRole("heading", { name: "Archive" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Add column/ }),
    ).toBeInTheDocument();
  });

  it("shows a read-only board for a non-owner without editor membership", async () => {
    vi.mocked(useAuth).mockReturnValue({ user: { _id: "viewer" } } as never);
    vi.mocked(kanbanApi.listBoards).mockResolvedValue({
      items: [{ ...board, owner: "other" }],
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    } as never);
    render(<KanbanPage />);
    expect(
      await screen.findByRole("heading", { name: "Launch" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add a card" }),
    ).not.toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Open card Draft" }));
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save Changes" }),
    ).not.toBeInTheDocument();
  });

  it("edits and deletes card details, including Markdown preview", async () => {
    const userEventSetup = userEvent.setup();
    render(<KanbanPage />);
    await userEventSetup.click(
      await screen.findByRole("button", { name: "Open card Draft" }),
    );
    await userEventSetup.click(screen.getByRole("button", { name: "Preview" }));
    expect(
      screen
        .getAllByText("bold note")
        .every((element) => element.tagName === "STRONG"),
    ).toBe(true);
    await userEventSetup.click(screen.getByRole("button", { name: "Write" }));
    await userEventSetup.clear(screen.getByPlaceholderText("Card title..."));
    await userEventSetup.type(
      screen.getByPlaceholderText("Card title..."),
      "Revised",
    );
    await userEventSetup.click(
      screen.getByRole("button", { name: "Save Changes" }),
    );
    await waitFor(() =>
      expect(kanbanApi.updateCard).toHaveBeenCalledWith("c1", {
        title: "Revised",
        description: "**bold note**",
      }),
    );

    await userEventSetup.click(
      screen.getByRole("button", { name: "Open card Revised" }),
    );
    await userEventSetup.click(
      screen.getByRole("button", { name: "Delete Card" }),
    );
    expect(screen.getAllByText("Delete Card")).toHaveLength(2);
    await userEventSetup.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() =>
      expect(kanbanApi.deleteCard).toHaveBeenCalledWith("c1"),
    );
  });

  it("removes board socket listeners and leaves without disconnecting the shared socket", async () => {
    const view = render(<KanbanPage />);
    await screen.findByRole("heading", { name: "Launch" });
    const connectListener = vi
      .mocked(socket.on)
      .mock.calls.find(([name]) => name === "connect")?.[1];
    const presenceListener = vi
      .mocked(socket.on)
      .mock.calls.find(([name]) => name === "board_presence")?.[1];
    (connectListener as (() => void) | undefined)?.();
    expect(socket.emit).toHaveBeenCalledWith("join_board", "b1", expect.any(Function));
    (presenceListener as ((payload: { users: { id: string; username: string }[] }) => void) | undefined)?.({
      users: [{ id: "me", username: "Owner" }, { id: "other", username: "Teammate" }],
    });
    expect(await screen.findByText("2 in board room")).toBeInTheDocument();
    view.unmount();
    expect(socket.off).toHaveBeenCalledWith("connect", connectListener);
    expect(socket.off).toHaveBeenCalledWith("board_presence", presenceListener);
    expect(socket.emit).toHaveBeenCalledWith("leave_board", "b1");
    expect(socket.disconnect).not.toHaveBeenCalled();
  });
});
