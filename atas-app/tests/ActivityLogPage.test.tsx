import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ActivityLogPage } from "@/features/activity/pages/ActivityLogPage";
import { activityApi } from "@/features/activity/api/activityApi";
import { useAuth } from "@/features/auth/context/AuthContext";

vi.mock("@/features/activity/api/activityApi", () => ({
  activityApi: { list: vi.fn() },
}));
vi.mock("@/features/auth/context/AuthContext", () => ({ useAuth: vi.fn() }));

describe("ActivityLogPage", () => {
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({ user: { _id: "me" } } as never);
    vi.mocked(activityApi.list).mockReset();
  });

  it("sorts newest first, groups by day, and labels actors", async () => {
    const now = new Date();
    const today = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      12,
    ).toISOString();
    const yesterdayDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      12,
    );
    vi.mocked(activityApi.list).mockResolvedValue({
      activities: [
        {
          _id: "old",
          userId: "x",
          actorId: { _id: "other", username: "Alex" },
          type: "task_created",
          text: "created old item",
          createdAt: yesterdayDate.toISOString(),
        },
        {
          _id: "me",
          userId: "me",
          actorId: { _id: "me", username: "Me" },
          type: "task_updated",
          text: "updated a board",
          createdAt: today,
        },
        {
          _id: "string",
          userId: "x",
          actorId: "unknown",
          type: "board_created",
          text: "created a board",
          createdAt: today,
        },
      ],
      pagination: { page: 1, limit: 20, count: 3, hasMore: false },
    });
    render(<ActivityLogPage />);
    expect(await screen.findByText("You updated a board")).toBeInTheDocument();
    expect(screen.getByText("Someone created a board")).toBeInTheDocument();
    expect(screen.getByText("Alex created old item")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Today" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Yesterday" })).toBeInTheDocument();
    expect(
      screen
        .getByText("You updated a board")
        .compareDocumentPosition(screen.getByText("Someone created a board")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows the empty state", async () => {
    vi.mocked(activityApi.list).mockResolvedValue({
      activities: [],
      pagination: { page: 1, limit: 20, count: 0, hasMore: false },
    });
    render(<ActivityLogPage />);
    expect(await screen.findByText("No activity yet")).toBeInTheDocument();
  });

  it("shows API errors", async () => {
    vi.mocked(activityApi.list).mockRejectedValue({
      response: { data: { message: "Activity unavailable" } },
    });
    render(<ActivityLogPage />);
    expect(await screen.findByText("Activity unavailable")).toBeInTheDocument();
  });

  it("filters entries by category and clears the filter", async () => {
    const user = userEvent.setup();
    const now = new Date().toISOString();
    vi.mocked(activityApi.list).mockResolvedValue({
      activities: [
        { _id: "task", userId: "me", actorId: { _id: "me", username: "Me" }, type: "task_created", text: "created a task", createdAt: now },
        { _id: "board", userId: "me", actorId: { _id: "me", username: "Me" }, type: "board_created", text: "created a board", createdAt: now },
        { _id: "team", userId: "me", actorId: { _id: "me", username: "Me" }, type: "team_created", text: "created a team", createdAt: now },
      ],
      pagination: { page: 1, limit: 20, count: 3, hasMore: false },
    });
    render(<ActivityLogPage />);
    await screen.findByText("You created a task");
    expect(screen.getByRole("heading", { name: "Activity summary" })).toBeInTheDocument();
    expect(screen.getByText("3 total entries")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Filter by Boards (1 entry)" }));
    expect(screen.getByText("You created a board")).toBeInTheDocument();
    expect(screen.queryByText("You created a task")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Boards" }));
    expect(screen.getByText("You created a board")).toBeInTheDocument();
    expect(screen.queryByText("You created a task")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tasks" }));
    expect(screen.getByText("You created a task")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Teams" }));
    expect(screen.getByText("You created a team")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByText("You created a board")).toBeInTheDocument();
    expect(screen.getByText("You created a task")).toBeInTheDocument();
  });
});
