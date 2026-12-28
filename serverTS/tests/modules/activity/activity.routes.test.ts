import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import express from "express";
import request from "supertest";

const USER_ID = "65f123456789012345678901";
const mockService = { getActivities: jest.fn<(...args: unknown[]) => Promise<unknown>>() };
jest.unstable_mockModule("../../../src/modules/activity/activity.service.js", () => mockService);
const { default: activityRouter } = await import("../../../src/modules/activity/activity.routes.js");

const app = express();
app.use((req, _res, next) => { req.user = { id: USER_ID }; next(); });
app.use("/activity", activityRouter);
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: err instanceof Error ? err.message : "error" } });
});

beforeEach(() => { jest.clearAllMocks(); });

describe("Activity Routes", () => {
    it("GET /activity returns paginated activities", async () => {
        const data = { activities: [{ _id: "a1", text: "Created task" }], pagination: { page: 1, limit: 100, count: 1, hasMore: false } };
        mockService.getActivities.mockResolvedValueOnce(data);
        const res = await request(app).get("/activity");
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ success: true, data });
    });

    it("GET /activity forwards page and limit", async () => {
        mockService.getActivities.mockResolvedValueOnce({ activities: [], pagination: { page: 2, limit: 10, count: 11, hasMore: false } });
        const res = await request(app).get("/activity?page=2&limit=10");
        expect(mockService.getActivities).toHaveBeenCalledWith(USER_ID, { page: 2, limit: 10 });
        expect(res.status).toBe(200);
    });

    it("GET /activity rejects invalid pagination with the error envelope", async () => {
        const res = await request(app).get("/activity?limit=101");
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });
});
