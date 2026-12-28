import { beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import TaskEditorPage from "@/features/tasks/pages/TaskEditorPage";
import { taskApi } from "@/features/tasks/api/taskApi";
import { createSocket } from "@/lib/socket";
import {
  TaskEditorProvider,
  useTaskEditor,
} from "@/features/tasks/context/TaskEditorContext";

vi.mock("@/features/tasks/api/taskApi", () => ({
  taskApi: {
    get: vi.fn(),
    update: vi.fn(),
    share: vi.fn(),
    unshare: vi.fn(),
    delete: vi.fn(),
  },
}));
vi.mock("@/lib/socket", () => ({ createSocket: vi.fn() }));

const socket = {
  connected: false,
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  connect: vi.fn(),
  disconnect: vi.fn(),
};
const detail = {
  _id: "t1",
  title: "Original",
  content: "Old body",
  status: "Pending" as const,
  createdBy: "me",
  isOwner: true,
  canEdit: true,
};
function Probe() {
  const editor = useTaskEditor();
  const [snapshot, setSnapshot] = useState("null");
  return (
    <>
      <button onClick={() => editor.applyActiveContent("Applied from context")}>
        Apply context
      </button>
      <button
        onClick={() => setSnapshot(JSON.stringify(editor.getActiveTask()))}
      >
        Read snapshot
      </button>
      <output aria-label="Task snapshot">{snapshot}</output>
    </>
  );
}
function renderEditor(initial = "/task/t1") {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <TaskEditorProvider>
        <Routes>
          <Route
            path="/task/:id"
            element={
              <>
                <TaskEditorPage />
                <Probe />
              </>
            }
          />
        </Routes>
      </TaskEditorProvider>
    </MemoryRouter>,
  );
}

describe("TaskEditorPage", () => {
  beforeEach(() => {
    vi.mocked(taskApi.get).mockReset().mockResolvedValue(detail);
    vi.mocked(taskApi.update)
      .mockReset()
      .mockResolvedValue({ message: "ok", task: detail });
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

  it("loads, edits, saves, and toggles view/edit modes", async () => {
    const user = userEvent.setup();
    renderEditor();
    expect(
      await screen.findByRole("heading", { name: "Original" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const title = screen.getByPlaceholderText("Untitled task");
    await user.clear(title);
    await user.type(title, "Changed");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(taskApi.update).toHaveBeenCalledWith("t1", {
        title: "Changed",
        content: "Old body",
        status: "Pending",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "Changed" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByPlaceholderText("Untitled task")).toHaveValue("Changed");
  });

  it("opens the task actions modal and exposes context snapshot/apply", async () => {
    const user = userEvent.setup();
    renderEditor();
    await screen.findByRole("heading", { name: "Original" });
    await user.click(screen.getByRole("button", { name: "Read snapshot" }));
    expect(screen.getByLabelText("Task snapshot")).toHaveTextContent(
      '"content":"Old body"',
    );
    await user.click(screen.getByRole("button", { name: "More actions" }));
    expect(
      screen.getByRole("dialog", { name: "Task actions" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "Apply context" }));
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByPlaceholderText("Start writing…")).toHaveValue(
      "Applied from context",
    );
  });

  it("joins and leaves the task room while preserving the shared socket", async () => {
    const view = renderEditor();
    await screen.findByRole("heading", { name: "Original" });
    await waitFor(() => expect(socket.on).toHaveBeenCalledWith("task_presence", expect.any(Function)));
    const connectListener = vi
      .mocked(socket.on)
      .mock.calls.find(([name]) => name === "connect")?.[1];
    const changeListener = vi
      .mocked(socket.on)
      .mock.calls.find(([name]) => name === "task_change")?.[1];
    const presenceListener = vi
      .mocked(socket.on)
      .mock.calls.find(([name]) => name === "task_presence")?.[1];
    (connectListener as (() => void) | undefined)?.();
    expect(socket.emit).toHaveBeenCalledWith("join_task", "t1", expect.any(Function));
    (presenceListener as ((payload: { users: { id: string; username: string }[] }) => void) | undefined)?.({
      users: [{ id: "me", username: "Owner" }, { id: "other", username: "Teammate" }],
    });
    expect(await screen.findByText("2 in room")).toBeInTheDocument();
    view.unmount();
    expect(socket.off).toHaveBeenCalledWith("connect", connectListener);
    expect(socket.off).toHaveBeenCalledWith("task_change", changeListener);
    expect(socket.off).toHaveBeenCalledWith("task_presence", presenceListener);
    expect(socket.emit).toHaveBeenCalledWith("leave_task", "t1");
    expect(socket.disconnect).not.toHaveBeenCalled();
  });
});
