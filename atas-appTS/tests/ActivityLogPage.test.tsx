import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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
    expect(screen.getAllByText("Today")).toHaveLength(1);
    expect(screen.getByText("Yesterday")).toBeInTheDocument();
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
});
