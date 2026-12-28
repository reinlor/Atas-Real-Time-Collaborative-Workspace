import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import express from "express";
import request from "supertest";

const USER_ID = "65f123456789012345678901";
const mockDashboardService = {
    getDashboardById: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};

jest.unstable_mockModule("../../../src/modules/dashboard/dashboard.service.js", () => mockDashboardService);
const { default: dashboardRoute } = await import("../../../src/modules/dashboard/dashboard.routes.js");
const { errorHandler } = await import("../../../src/middleware/errorHandler.js");

const app = express();
app.use((req, _res, next) => {
    req.user = { id: USER_ID };
    next();
});
app.use("/dashboard", dashboardRoute);
app.use(errorHandler);

beforeEach(() => {
    jest.clearAllMocks();
});

describe("Dashboard Routes", () => {
    it("GET /dashboard/get returns the aggregated dashboard in a success envelope", async () => {
        const result = {
            dashboardData: {
                stats: { totalTask: 3, inProgress: 1, completed: 1, shared: 1 },
                recentTask: [],
                recentActivity: [],
            },
            taskData: [{ _id: "task-id", title: "Recent", status: "Pending" }],
        };
        mockDashboardService.getDashboardById.mockResolvedValueOnce(result);

        const res = await request(app).get("/dashboard/get");

        expect(mockDashboardService.getDashboardById).toHaveBeenCalledWith(USER_ID);
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ success: true, data: result });
    });

    it("GET /dashboard/get returns 401 when no authenticated user is present", async () => {
        const unauthenticatedApp = express();
        unauthenticatedApp.use("/dashboard", dashboardRoute);
        unauthenticatedApp.use(errorHandler);

        const res = await request(unauthenticatedApp).get("/dashboard/get");

        expect(res.status).toBe(401);
        expect(res.body).toEqual({
            success: false,
            error: { code: "UNAUTHORIZED", message: "Authentication required" },
        });
        expect(mockDashboardService.getDashboardById).not.toHaveBeenCalled();
    });

    it("GET /dashboard/get returns 400 for an invalid authenticated user ID", async () => {
        const invalidApp = express();
        invalidApp.use((req, _res, next) => {
            req.user = { id: "invalid-id" };
            next();
        });
        invalidApp.use("/dashboard", dashboardRoute);

        const res = await request(invalidApp).get("/dashboard/get");

        expect(res.status).toBe(400);
        expect(res.body).toEqual({
            success: false,
            error: { code: "BAD_REQUEST", message: "Invalid user ID format" },
        });
        expect(mockDashboardService.getDashboardById).not.toHaveBeenCalled();
    });

    it("GET /dashboard/get forwards service failures to the shared error handler", async () => {
        mockDashboardService.getDashboardById.mockRejectedValueOnce(new Error("Database unavailable"));

        const res = await request(app).get("/dashboard/get");

        expect(res.status).toBe(500);
        expect(res.body).toEqual({
            success: false,
            error: { code: "INTERNAL_ERROR", message: "Database unavailable" },
        });
    });
});
