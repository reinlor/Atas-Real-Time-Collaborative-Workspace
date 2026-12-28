import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import express from "express";
import request from "supertest";

const USER_ID = "65f123456789012345678901";
const NOTIFICATION_ID = "65f123456789012345678920";
const mockService = {
    getNotifications: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    markNotificationAsRead: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    markAllNotificationsAsRead: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};

jest.unstable_mockModule("../../../src/modules/notification/notification.service.js", () => mockService);
const { default: notificationRoutes } = await import("../../../src/modules/notification/notification.routes.js");
const { AppError, errorHandler } = await import("../../../src/middleware/errorHandler.js");

function makeApp(authenticated = true) {
    const app = express();
    app.use(express.json());
    if (authenticated) app.use((req, _res, next) => { req.user = { id: USER_ID }; next(); });
    app.use("/notification", notificationRoutes);
    app.use(errorHandler);
    return app;
}

beforeEach(() => { jest.clearAllMocks(); });

describe("Notification routes", () => {
    it("GET / returns a paginated success envelope", async () => {
        const result = { notifications: [], pagination: { page: 1, limit: 20, count: 0, hasMore: false } };
        mockService.getNotifications.mockResolvedValueOnce(result);
        const response = await request(makeApp()).get("/notification");
        expect(response.status).toBe(200);
        expect(response.body).toEqual({ success: true, data: result });
        expect(mockService.getNotifications).toHaveBeenCalledWith(USER_ID, { page: 1, limit: 20 });
    });

    it("GET / validates pagination", async () => {
        const response = await request(makeApp()).get("/notification?page=0");
        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe("BAD_REQUEST");
    });

    it("PATCH /:id/read marks one notification read", async () => {
        const result = { _id: NOTIFICATION_ID, type: "invite", text: "Team invite", userId: USER_ID, read: true };
        mockService.markNotificationAsRead.mockResolvedValueOnce(result);
        const response = await request(makeApp()).patch(`/notification/${NOTIFICATION_ID}/read`);
        expect(response.status).toBe(200);
        expect(response.body).toEqual({ success: true, data: result });
        expect(mockService.markNotificationAsRead).toHaveBeenCalledWith(USER_ID, NOTIFICATION_ID);
    });

    it("PATCH /:id/read rejects invalid IDs and returns not found for inaccessible IDs", async () => {
        const invalid = await request(makeApp()).patch("/notification/nope/read");
        expect(invalid.status).toBe(400);
        mockService.markNotificationAsRead.mockRejectedValueOnce(new AppError("Notification not found", 404));
        const missing = await request(makeApp()).patch(`/notification/${NOTIFICATION_ID}/read`);
        expect(missing.status).toBe(404);
        expect(missing.body.error.code).toBe("NOT_FOUND");
    });

    it("PATCH /read-all marks all notifications read", async () => {
        const result = { message: "All marked as read", modifiedCount: 2 };
        mockService.markAllNotificationsAsRead.mockResolvedValueOnce(result);
        const response = await request(makeApp()).patch("/notification/read-all");
        expect(response.status).toBe(200);
        expect(response.body).toEqual({ success: true, data: result });
    });

    it("returns a 401 error envelope without an authenticated user", async () => {
        const response = await request(makeApp(false)).get("/notification");
        expect(response.status).toBe(401);
        expect(response.body).toEqual({ success: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } });
    });
});
