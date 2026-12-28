import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/apiClient";
import { taskApi } from "@/features/tasks/api/taskApi";
import { dashboardApi } from "@/features/dashboard/api/dashboardApi";
import { assistantApi } from "@/features/assistant/api/assistantApi";

vi.mock("@/lib/apiClient", () => ({
  apiRequest: vi.fn().mockResolvedValue({}),
}));

describe("Phase 2 API helpers", () => {
  beforeEach(() =>
    vi
      .mocked(apiRequest)
      .mockReset()
      .mockResolvedValue({} as never),
  );

  it("uses task endpoints, methods, and payloads", async () => {
    const create = {
      title: "Task",
      content: "body",
      status: "Pending" as const,
    };
    const update = {
      title: "Edited",
      content: "new",
      status: "Complete" as const,
    };
    await taskApi.list({ status: "pending", sort: "oldest", scope: "shared" });
    await taskApi.get("a/b");
    await taskApi.create(create);
    await taskApi.update("id 1", update);
    await taskApi.share("id 1", "team");
    await taskApi.unshare("id 1");
    await taskApi.delete("id 1");
    expect(vi.mocked(apiRequest).mock.calls).toEqual([
      [
        "/api/task/get?status=pending&sort=oldest&scope=shared",
        { signal: undefined },
      ],
      ["/api/task/get/a%2Fb"],
      ["/api/task/create", { method: "POST", body: create }],
      ["/api/task/update/id%201", { method: "PATCH", body: update }],
      ["/api/task/update/id%201", { method: "PATCH", body: { team: "team" } }],
      ["/api/task/update/id%201", { method: "PATCH", body: { team: null } }],
      ["/api/task/delete/id%201", { method: "DELETE" }],
    ]);
  });

  it("uses dashboard and assistant endpoints", async () => {
    const controller = new AbortController();
    const request = { prompt: "Make a plan" };
    await dashboardApi.get(controller.signal);
    await assistantApi.generate(request);
    expect(vi.mocked(apiRequest).mock.calls).toEqual([
      ["/api/dashboard/get", { signal: controller.signal }],
      ["/api/ai/generate", { method: "POST", body: request }],
    ]);
  });
});
