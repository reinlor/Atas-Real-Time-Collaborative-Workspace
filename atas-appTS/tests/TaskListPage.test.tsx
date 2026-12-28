import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import TaskListPage from "@/features/tasks/pages/TaskListPage";
import { taskApi } from "@/features/tasks/api/taskApi";

vi.mock("@/features/tasks/api/taskApi", () => ({
  taskApi: { list: vi.fn(), create: vi.fn() },
}));
vi.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => ({ user: { _id: "me" } }),
}));

const tasks = [
  {
    _id: "mine-p",
    title: "Mine pending",
    status: "Pending" as const,
    createdBy: "me",
    createdAt: "2026-01-01",
  },
  {
    _id: "shared-c",
    title: "Shared complete",
    status: "Complete" as const,
    createdBy: "other",
    createdAt: "2026-03-01",
  },
  {
    _id: "mine-ip",
    title: "Mine progress",
    status: "In Progress" as const,
    createdBy: "me",
    createdAt: "2026-02-01",
  },
];

function Location() {
  const location = useLocation();
  return (
    <output aria-label="Location">
      {location.pathname}
      {location.search}
    </output>
  );
}
function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/task"]}>
      <Routes>
        <Route path="/task" element={<TaskListPage />} />
        <Route path="/task/:id" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("TaskListPage", () => {
  beforeEach(() => {
    vi.mocked(taskApi.list).mockReset().mockResolvedValue(tasks);
    vi.mocked(taskApi.create)
      .mockReset()
      .mockResolvedValue({
        _id: "new-id",
        title: "Untitled task",
        status: "Pending",
        createdBy: "me",
      });
  });

  it("filters by status and scope, and sorts oldest first", async () => {
    const user = userEvent.setup();
    renderPage();
    expect(
      await screen.findByRole("button", { name: "Open task: Mine pending" }),
    ).toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText("Filter tasks by status"),
      "complete",
    );
    expect(
      await screen.findByRole("button", { name: "Open task: Shared complete" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open task: Mine pending" }),
    ).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText("Filter tasks by status"),
      "all",
    );
    await user.selectOptions(
      screen.getByLabelText("Filter task scope"),
      "shared",
    );
    expect(
      await screen.findByRole("button", { name: "Open task: Shared complete" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open task: Mine pending" }),
    ).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText("Filter task scope"),
      "local",
    );
    await user.selectOptions(screen.getByLabelText("Sort tasks"), "oldest");
    const cards = await screen.findAllByRole("button", { name: /Open task:/ });
    expect(cards.map((card) => card.getAttribute("aria-label"))).toEqual([
      "Open task: Mine pending",
      "Open task: Mine progress",
    ]);
  });

  it("shows the empty state and creates a task to its editor route", async () => {
    const user = userEvent.setup();
    vi.mocked(taskApi.list).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText("No tasks yet")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "New task" })[0]);
    expect(await screen.findByLabelText("Location")).toHaveTextContent(
      "/task/new-id?new=true",
    );
    expect(taskApi.create).toHaveBeenCalledWith({
      title: "Untitled task",
      status: "Pending",
      content: "",
    });
  });
});
