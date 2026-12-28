import { describe, expect, it } from "@jest/globals";
import mongoose from "mongoose";
import {
    taskSchema,
    createTaskSchema,
    updateTaskSchema,
    getTasksQuerySchema,
} from "../../../src/modules/task/task.schema.js";

const VALID_USER_ID = "65f123456789012345678901";
const VALID_TEAM_ID = "65f123456789012345678902";

describe("Task Zod Schemas (task.schema.ts)", () => {
    describe("taskSchema", () => {
        it("accepts valid task input and defaults status to Pending and team to null", () => {
            const result = taskSchema.safeParse({
                title: "  Write tests  ",
                content: "Some markdown",
                createdBy: VALID_USER_ID,
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.title).toBe("Write tests");
                expect(result.data.content).toBe("Some markdown");
                expect(result.data.status).toBe("Pending");
                expect(result.data.team).toBeNull();
                expect(result.data.createdBy).toBeInstanceOf(mongoose.Types.ObjectId);
                expect(result.data.createdBy.toString()).toBe(VALID_USER_ID);
            }
        });

        it("transforms valid team ObjectId string", () => {
            const result = taskSchema.safeParse({
                title: "Team task",
                createdBy: VALID_USER_ID,
                team: VALID_TEAM_ID,
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.team).toBeInstanceOf(mongoose.Types.ObjectId);
                expect(result.data.team?.toString()).toBe(VALID_TEAM_ID);
            }
        });

        it("rejects invalid createdBy ObjectId", () => {
            const result = taskSchema.safeParse({
                title: "Task",
                createdBy: "not-an-id",
            });

            expect(result.success).toBe(false);
        });
    });

    describe("createTaskSchema", () => {
        it("accepts valid creation payload with optional content", () => {
            const result = createTaskSchema.safeParse({
                title: "  Ship feature  ",
                status: "In Progress",
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toEqual({
                    title: "Ship feature",
                    status: "In Progress",
                });
            }
        });

        it("rejects missing status", () => {
            const result = createTaskSchema.safeParse({
                title: "Task without status",
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.issues[0]?.message).toBe("Title and status should not be empty");
            }
        });

        it("rejects empty or whitespace-only title", () => {
            const result = createTaskSchema.safeParse({
                title: "   ",
                status: "Pending",
            });

            expect(result.success).toBe(false);
        });

        it("rejects title exceeding 150 characters", () => {
            const result = createTaskSchema.safeParse({
                title: "a".repeat(151),
                status: "Pending",
            });

            expect(result.success).toBe(false);
        });

        it("rejects invalid status enum value", () => {
            const result = createTaskSchema.safeParse({
                title: "Task",
                status: "Archived",
            });

            expect(result.success).toBe(false);
        });
    });

    describe("updateTaskSchema", () => {
        it("accepts partial updates for allowed fields", () => {
            const result = updateTaskSchema.safeParse({
                title: "Updated title",
                status: "Complete",
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toEqual({
                    title: "Updated title",
                    status: "Complete",
                });
            }
        });

        it("allows setting team to null to unshare", () => {
            const result = updateTaskSchema.safeParse({ team: null });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toEqual({ team: null });
            }
        });

        it("transforms valid team string to ObjectId", () => {
            const result = updateTaskSchema.safeParse({ team: VALID_TEAM_ID });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.team).toBeInstanceOf(mongoose.Types.ObjectId);
                expect(result.data.team?.toString()).toBe(VALID_TEAM_ID);
            }
        });

        it("rejects invalid team ObjectId", () => {
            const result = updateTaskSchema.safeParse({ team: "bad-id" });

            expect(result.success).toBe(false);
        });

        it("rejects unknown fields like createdBy (strict mode)", () => {
            const result = updateTaskSchema.safeParse({
                title: "Safe",
                createdBy: VALID_USER_ID,
            });

            expect(result.success).toBe(false);
        });
    });

    describe("getTasksQuerySchema", () => {
        it("applies defaults when query params are omitted", () => {
            const result = getTasksQuerySchema.safeParse({});

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toEqual({
                    status: "all",
                    sort: "latest",
                    scope: "all",
                });
            }
        });

        it("lowercases valid query params", () => {
            const result = getTasksQuerySchema.safeParse({
                status: "In Progress",
                sort: "OLDEST",
                scope: "SHARED",
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toEqual({
                    status: "in progress",
                    sort: "oldest",
                    scope: "shared",
                });
            }
        });

        it("rejects invalid status filter", () => {
            const result = getTasksQuerySchema.safeParse({ status: "done" });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.issues[0]?.message).toBe("Invalid status filter");
            }
        });

        it("rejects invalid sort option", () => {
            const result = getTasksQuerySchema.safeParse({ sort: "alphabetical" });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.issues[0]?.message).toBe("Invalid sort option");
            }
        });

        it("rejects invalid task scope", () => {
            const result = getTasksQuerySchema.safeParse({ scope: "public" });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.issues[0]?.message).toBe("Invalid task scope");
            }
        });
    });
});
