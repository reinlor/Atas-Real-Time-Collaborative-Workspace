import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/apiClient";
import { ApiError } from "@/types/api";

afterEach(() => vi.unstubAllGlobals());
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("apiRequest", () => {
  it("unwraps success envelopes", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(jsonResponse({ success: true, data: { id: 7 } })),
    );
    await expect(apiRequest("/thing")).resolves.toEqual({ id: 7 });
  });
  it("maps error envelopes", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(
            { success: false, error: { message: "Nope", code: "BAD" } },
            400,
          ),
        ),
    );
    await expect(apiRequest("/thing")).rejects.toMatchObject({
      name: "ApiError",
      message: "Nope",
      statusCode: 400,
      payload: { code: "BAD" },
    });
  });
  it("handles non JSON responses and network failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("plain", { headers: { "content-type": "text/plain" } }),
        ),
    );
    await expect(apiRequest("/thing")).resolves.toBeUndefined();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(apiRequest("/thing")).rejects.toMatchObject({
      name: "ApiError",
      message: "offline",
      statusCode: 0,
    });
  });
  it("includes credentials by default", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ success: true, data: 1 }));
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/thing");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      credentials: "include",
    });
  });
});
