import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import type { Request, Response, NextFunction } from "express";

const USER_ID = "65f123456789012345678901";
const payload = { activities: [], pagination: { page: 1, limit: 100, count: 0, hasMore: false } };
const mockService = { getActivities: jest.fn<(...args: unknown[]) => Promise<unknown>>() };
jest.unstable_mockModule("../../../src/modules/activity/activity.service.js", () => mockService);
const controller = await import("../../../src/modules/activity/activity.controller.js");

function makeRes() {
    const res = { status: jest.fn(), json: jest.fn() } as unknown as Response;
    (res.status as jest.Mock).mockReturnValue(res);
    (res.json as jest.Mock).mockReturnValue(res);
    return res;
}

beforeEach(() => { jest.clearAllMocks(); });

describe("Activity Controller", () => {
    it("returns the activity feed in the success envelope", async () => {
        mockService.getActivities.mockResolvedValueOnce(payload);
        const req = { user: { id: USER_ID }, query: {} } as unknown as Request;
        const res = makeRes();
        await controller.getActivities(req, res, jest.fn() as NextFunction);
        expect(mockService.getActivities).toHaveBeenCalledWith(USER_ID, { page: 1, limit: 100 });
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({ success: true, data: payload });
    });

    it("returns 401 for missing authentication", async () => {
        const res = makeRes();
        await controller.getActivities({ query: {} } as Request, res, jest.fn() as NextFunction);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ success: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } });
    });

    it("returns 400 for invalid user ID or pagination", async () => {
        const res = makeRes();
        await controller.getActivities({ user: { id: "bad" }, query: {} } as unknown as Request, res, jest.fn() as NextFunction);
        expect(res.status).toHaveBeenCalledWith(400);
        const secondRes = makeRes();
        await controller.getActivities({ user: { id: USER_ID }, query: { limit: "0" } } as unknown as Request, secondRes, jest.fn() as NextFunction);
        expect(secondRes.status).toHaveBeenCalledWith(400);
        expect(mockService.getActivities).not.toHaveBeenCalled();
    });

    it("forwards service failures to error middleware", async () => {
        const err = new Error("database unavailable");
        mockService.getActivities.mockRejectedValueOnce(err);
        const next = jest.fn() as NextFunction;
        await controller.getActivities({ user: { id: USER_ID }, query: {} } as unknown as Request, makeRes(), next);
        expect(next).toHaveBeenCalledWith(err);
    });
});
