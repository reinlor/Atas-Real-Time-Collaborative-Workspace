import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import TaskAssistant from "@/features/assistant/components/TaskAssistant";
import { assistantApi } from "@/features/assistant/api/assistantApi";

const editorMocks = vi.hoisted(() => ({
  getActiveTask: vi.fn(),
  applyActiveContent: vi.fn(),
}));
vi.mock("@/features/tasks/context/TaskEditorContext", () => ({
  useTaskEditor: () => editorMocks,
}));
vi.mock("@/features/assistant/api/assistantApi", () => ({
  assistantApi: { generate: vi.fn() },
}));

describe("TaskAssistant", () => {
  beforeEach(() => {
    editorMocks.getActiveTask
      .mockReset()
      .mockReturnValue({
        taskId: "task-1",
        title: "Plan",
        content: "Old line",
        status: "Pending",
      });
    editorMocks.applyActiveContent.mockReset();
    vi.mocked(assistantApi.generate)
      .mockReset()
      .mockResolvedValue({ markdown: "New line" });
  });

  it("submits a prompt, previews the diff, and applies generated content to the editor context", async () => {
    const user = userEvent.setup();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    render(
      <MemoryRouter>
        <TaskAssistant />
      </MemoryRouter>,
    );
    await user.click(
      screen.getByRole("button", { name: "Open task assistant" }),
    );
    const prompt = screen.getByPlaceholderText(
      "e.g. Prep slides for Friday's demo",
    );
    await user.type(prompt, "Add a new line");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(
      await screen.findByText("Here's what would change:"),
    ).toBeInTheDocument();
    expect(assistantApi.generate).toHaveBeenCalledWith({
      prompt: expect.stringContaining('Requested change: "Add a new line"'),
    });
    expect(screen.getByText("New line")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Apply changes" }));
    expect(editorMocks.applyActiveContent).toHaveBeenCalledWith("New line");
    expect(
      screen.getByRole("button", { name: "Open task assistant" }),
    ).toBeInTheDocument();
  });
});
