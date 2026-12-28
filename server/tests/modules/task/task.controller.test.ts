import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import type { Request, Response, NextFunction } from "express";

const USER_ID = "65f123456789012345678901";
const TASK_ID = "65f123456789012345678910";

const mockTaskService = {
    createTask: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    updateTask: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    getTasks: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    getTaskById: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    deleteTask: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};

jest.unstable_mockModule("../../../src/modules/task/task.service.js", () => mockTaskService);

const controller = await import("../../../src/modules/task/task.controller.js");

function createMockRes() {
    const res = {
        status: jest.fn(),
        json: jest.fn(),
    } as unknown as Response;
    (res.status as jest.Mock).mockReturnValue(res);
    (res.json as jest.Mock).mockReturnValue(res);
    return res;
}

beforeEach(() => {
    jest.clearAllMocks();
});

describe("Task Controller (task.controller.ts)", () => {
    describe("createTask", () => {
        it("returns 401 when req.user is missing", async () => {
            const req = { body: { title: "Test", status: "Pending" } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "UNAUTHORIZED", message: "Authentication required" },
            });
            expect(mockTaskService.createTask).not.toHaveBeenCalled();
        });

        it("returns 400 when user ID is invalid", async () => {
            const req = {
                user: { id: "bad-id" },
                body: { title: "Test", status: "Pending" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid user ID format" },
            });
        });

        it("returns 400 when title or status is missing", async () => {
            const req = {
                user: { id: USER_ID },
                body: { title: "Task without status" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Title and status should not be empty" },
            });
            expect(mockTaskService.createTask).not.toHaveBeenCalled();
        });

        it("returns 201 with created task in success envelope", async () => {
            const created = { _id: TASK_ID, title: "New Task", status: "Pending" };
            mockTaskService.createTask.mockResolvedValueOnce(created);
            const req = {
                user: { id: USER_ID },
                body: { title: "New Task", content: "Body", status: "Pending" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTask(req, res, next);

            expect(mockTaskService.createTask).toHaveBeenCalledWith(USER_ID, {
                title: "New Task",
                content: "Body",
                status: "Pending",
            });
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: created,
            });
            expect(next).not.toHaveBeenCalled();
        });

        it("forwards service errors to next", async () => {
            const err = new Error("DB failure");
            mockTaskService.createTask.mockRejectedValueOnce(err);
            const req = {
                user: { id: USER_ID },
                body: { title: "New Task", status: "Pending" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTask(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe("updateTask", () => {
        it("returns 401 when req.user is missing", async () => {
            const req = { params: { id: TASK_ID }, body: { title: "Updated" } } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "UNAUTHORIZED", message: "Authentication required" },
            });
        });

        it("returns 400 when task ID is invalid", async () => {
            const req = {
                user: { id: USER_ID },
                params: { id: "invalid" },
                body: { title: "Updated" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid task ID format" },
            });
        });

        it("returns 400 when update payload contains disallowed fields", async () => {
            const req = {
                user: { id: USER_ID },
                params: { id: TASK_ID },
                body: { createdBy: USER_ID },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(mockTaskService.updateTask).not.toHaveBeenCalled();
        });

        it("returns 200 with updated task payload", async () => {
            const payload = {
                message: "Task updated successfully",
                task: { _id: TASK_ID, title: "Updated", status: "Complete" },
            };
            mockTaskService.updateTask.mockResolvedValueOnce(payload);
            const req = {
                user: { id: USER_ID },
                params: { id: TASK_ID },
                body: { title: "Updated", status: "Complete" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTask(req, res, next);

            expect(mockTaskService.updateTask).toHaveBeenCalledWith(USER_ID, TASK_ID, {
                title: "Updated",
                status: "Complete",
            });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: payload,
            });
        });

        it("forwards service errors to next", async () => {
            const err = new Error("Forbidden");
            mockTaskService.updateTask.mockRejectedValueOnce(err);
            const req = {
                user: { id: USER_ID },
                params: { id: TASK_ID },
                body: { title: "Updated" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTask(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe("getTask", () => {
        it("returns 401 when req.user is missing", async () => {
            const req = { query: {} } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
        });

        it("returns 400 for invalid user ID format", async () => {
            const req = { user: { id: "bad" }, query: {} } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid user ID format" },
            });
        });

        it("returns 400 for invalid status filter", async () => {
            const req = {
                user: { id: USER_ID },
                query: { status: "bogus" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid status filter" },
            });
        });

        it("returns 200 with tasks list in success envelope", async () => {
            const tasks = [{ _id: TASK_ID, title: "Task 1" }];
            mockTaskService.getTasks.mockResolvedValueOnce(tasks);
            const req = {
                user: { id: USER_ID },
                query: { status: "Pending", sort: "oldest", scope: "local" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getTask(req, res, next);

            expect(mockTaskService.getTasks).toHaveBeenCalledWith(USER_ID, {
                status: "pending",
                sort: "oldest",
                scope: "local",
            });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: tasks,
            });
        });
    });

    describe("getTaskById", () => {
        it("returns 400 for invalid task ID format", async () => {
            const req = {
                user: { id: USER_ID },
                params: { id: "bad-task-id" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getTaskById(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid task ID format" },
            });
        });

        it("returns 200 with task detail in success envelope", async () => {
            const taskDetail = { _id: TASK_ID, title: "Detail", isOwner: true, canEdit: true };
            mockTaskService.getTaskById.mockResolvedValueOnce(taskDetail);
            const req = {
                user: { id: USER_ID },
                params: { id: TASK_ID },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getTaskById(req, res, next);

            expect(mockTaskService.getTaskById).toHaveBeenCalledWith(USER_ID, TASK_ID);
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: taskDetail,
            });
        });

        it("forwards service errors to next", async () => {
            const err = new Error("Not found");
            mockTaskService.getTaskById.mockRejectedValueOnce(err);
            const req = {
                user: { id: USER_ID },
                params: { id: TASK_ID },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getTaskById(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe("deleteTask", () => {
        it("returns 400 for invalid task ID format", async () => {
            const req = {
                user: { id: USER_ID },
                params: { id: "bad-id" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.deleteTask(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid task ID format" },
            });
        });

        it("returns 200 with delete confirmation in success envelope", async () => {
            mockTaskService.deleteTask.mockResolvedValueOnce({
                message: "Task Deleted Successfully",
            });
            const req = {
                user: { id: USER_ID },
                params: { id: TASK_ID },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.deleteTask(req, res, next);

            expect(mockTaskService.deleteTask).toHaveBeenCalledWith(USER_ID, TASK_ID);
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: { message: "Task Deleted Successfully" },
            });
        });

        it("forwards service errors to next", async () => {
            const err = new Error("Delete failed");
            mockTaskService.deleteTask.mockRejectedValueOnce(err);
            const req = {
                user: { id: USER_ID },
                params: { id: TASK_ID },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.deleteTask(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });
});
