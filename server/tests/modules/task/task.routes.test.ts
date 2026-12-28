import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import express from "express";
import request from "supertest";

const USER_ID = "65f123456789012345678901";
const TASK_ID = "65f123456789012345678910";

const mockTaskService = {
    createTask: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    updateTask: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    getTasks: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    getTaskById: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    deleteTask: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    resolveTaskPermissions: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({
        isOwner: true,
        canEdit: true,
        hasAccess: true,
    }),
};

const mockLogger = {
    child: jest.fn(() => mockLogger),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};

const passthrough = (_req: express.Request, _res: express.Response, next: express.NextFunction) =>
    next();

const mockAuth = (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    req.user = { id: USER_ID };
    next();
};

jest.unstable_mockModule("../../../src/modules/task/task.service.js", () => mockTaskService);
jest.unstable_mockModule("../../../src/shared/utils/index.js", () => ({
    logger: mockLogger,
    sanitizedError: (err: unknown) => (err instanceof Error ? err.message : String(err)),
}));
jest.unstable_mockModule("../../../src/middleware/auth.js", () => ({
    default: mockAuth,
}));
jest.unstable_mockModule("../../../src/middleware/rateLimit.js", () => ({
    apiRateLimiter: passthrough,
    authRateLimiter: passthrough,
    loginRateLimiter: passthrough,
    registerRateLimiter: passthrough,
}));
jest.unstable_mockModule("../../../src/routes/health.routes.js", () => ({
    default: express.Router(),
}));

const { default: apiRouter } = await import("../../../src/routes/index.js");
const { AppError, errorHandler } = await import("../../../src/middleware/errorHandler.js");

const app = express();
app.use(express.json());
app.use("/api", apiRouter);
app.use(errorHandler);

beforeEach(() => {
    jest.clearAllMocks();
});

describe("Task Routes (task.routes.ts)", () => {
    it("POST /api/task/create creates a task and returns 201", async () => {
        const created = { _id: TASK_ID, title: "New Task", status: "Pending" };
        mockTaskService.createTask.mockResolvedValueOnce(created);

        const res = await request(app)
            .post("/api/task/create")
            .send({ title: "New Task", content: "Details", status: "Pending" });

        expect(res.status).toBe(201);
        expect(res.body).toEqual({
            success: true,
            data: created,
        });
    });

    it("POST /api/task/create returns 400 error envelope when status is missing", async () => {
        const res = await request(app)
            .post("/api/task/create")
            .send({ title: "Missing status" });

        expect(res.status).toBe(400);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: "BAD_REQUEST",
                message: "Title and status should not be empty",
            },
        });
    });

    it("PATCH /api/task/update/:id updates a task and returns 200", async () => {
        const updated = {
            message: "Task updated successfully",
            task: { _id: TASK_ID, title: "Updated", status: "Complete" },
        };
        mockTaskService.updateTask.mockResolvedValueOnce(updated);

        const res = await request(app)
            .patch(`/api/task/update/${TASK_ID}`)
            .send({ title: "Updated", status: "Complete" });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: updated,
        });
    });

    it("PATCH /api/task/update/:id propagates 403 AppError through errorHandler", async () => {
        mockTaskService.updateTask.mockRejectedValueOnce(
            new AppError("You do not have permission to edit this task", 403),
        );

        const res = await request(app)
            .patch(`/api/task/update/${TASK_ID}`)
            .send({ title: "Blocked" });

        expect(res.status).toBe(403);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: "FORBIDDEN",
                message: "You do not have permission to edit this task",
            },
        });
    });

    it("GET /api/task/get returns 200 with filtered task list", async () => {
        const tasks = [{ _id: TASK_ID, title: "Listed Task", status: "In Progress" }];
        mockTaskService.getTasks.mockResolvedValueOnce(tasks);

        const res = await request(app)
            .get("/api/task/get?status=in%20progress&sort=oldest&scope=shared");

        expect(mockTaskService.getTasks).toHaveBeenCalledWith(USER_ID, {
            status: "in progress",
            sort: "oldest",
            scope: "shared",
        });
        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: tasks,
        });
    });

    it("GET /api/task/get returns 400 error envelope for invalid scope", async () => {
        const res = await request(app).get("/api/task/get?scope=invalid");

        expect(res.status).toBe(400);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: "BAD_REQUEST",
                message: "Invalid task scope",
            },
        });
    });

    it("GET /api/task/get/:id returns 200 with task detail", async () => {
        const detail = { _id: TASK_ID, title: "Single", isOwner: true, canEdit: true };
        mockTaskService.getTaskById.mockResolvedValueOnce(detail);

        const res = await request(app).get(`/api/task/get/${TASK_ID}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: detail,
        });
    });

    it("GET /api/task/get/:id propagates 404 AppError through errorHandler", async () => {
        mockTaskService.getTaskById.mockRejectedValueOnce(
            new AppError("Task not found", 404),
        );

        const res = await request(app).get(`/api/task/get/${TASK_ID}`);

        expect(res.status).toBe(404);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: "NOT_FOUND",
                message: "Task not found",
            },
        });
    });

    it("DELETE /api/task/delete/:id returns 200 with deletion confirmation", async () => {
        mockTaskService.deleteTask.mockResolvedValueOnce({
            message: "Task Deleted Successfully",
        });

        const res = await request(app).delete(`/api/task/delete/${TASK_ID}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: { message: "Task Deleted Successfully" },
        });
    });

    it("DELETE /api/task/delete/:id propagates 404 AppError through errorHandler", async () => {
        mockTaskService.deleteTask.mockRejectedValueOnce(
            new AppError("Task not found", 404),
        );

        const res = await request(app).delete(`/api/task/delete/${TASK_ID}`);

        expect(res.status).toBe(404);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: "NOT_FOUND",
                message: "Task not found",
            },
        });
    });
});
