import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import mongoose from "mongoose";

const USER_ID = "65f123456789012345678901";
const OTHER_USER_ID = "65f123456789012345678902";
const TEAM_OWNER_ID = "65f123456789012345678903";
const MEMBER_ID = "65f123456789012345678904";
const TASK_ID = "65f123456789012345678910";
const TEAM_ID = "65f123456789012345678920";
const NEW_TEAM_ID = "65f123456789012345678921";

const mockTaskModel = {
    create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    findById: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    find: jest.fn<(...args: unknown[]) => unknown>(),
    findOneAndDelete: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};

const mockTeamModel = {
    findById: jest.fn<(...args: unknown[]) => unknown>(),
    find: jest.fn<(...args: unknown[]) => unknown>(),
};

const mockAccountModel = {
    findById: jest.fn<(...args: unknown[]) => unknown>(),
};

const mockSharedServices = {
    transactionRunService: jest.fn<
        (fn: (session: unknown) => Promise<unknown>) => Promise<unknown>
    >(),
    createAndEmitNotification: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    createOrUpdateEmitDashboard: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    createActivityForUsers: jest.fn<(...args: unknown[]) => Promise<void>>(),
    getJson: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    setJson: jest.fn<(...args: unknown[]) => Promise<void>>(),
    deleteKeys: jest.fn<(...args: unknown[]) => Promise<number>>(),
    invalidateUserCaches: jest.fn<(...args: unknown[]) => Promise<void>>(),
    invalidateTaskCaches: jest.fn<(...args: unknown[]) => Promise<void>>(),
};

const mockLogger = {
    child: jest.fn(() => mockLogger),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};

jest.unstable_mockModule("../../../src/modules/task/task.model.js", () => ({
    Task: mockTaskModel,
}));
jest.unstable_mockModule("../../../src/modules/team/team.model.js", () => ({
    Team: mockTeamModel,
}));
jest.unstable_mockModule("../../../src/modules/account/account.model.js", () => ({
    Account: mockAccountModel,
}));
jest.unstable_mockModule("../../../src/shared/services/index.js", () => mockSharedServices);
jest.unstable_mockModule("../../../src/shared/utils/index.js", () => ({
    logger: mockLogger,
    sanitizedError: (err: unknown) => (err instanceof Error ? err.message : String(err)),
}));

const service = await import("../../../src/modules/task/task.service.js");

function makeSelectQuery(resolvedValue: unknown) {
    return {
        select: jest.fn<() => Promise<unknown>>().mockResolvedValueOnce(resolvedValue),
    };
}

function makeSortQuery(resolvedValue: unknown) {
    return {
        sort: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValueOnce(resolvedValue),
    };
}

beforeEach(() => {
    jest.clearAllMocks();
    mockSharedServices.transactionRunService.mockImplementation(async (fn) => fn({ id: "session-1" }));
    mockSharedServices.createAndEmitNotification.mockResolvedValue(undefined);
    mockSharedServices.createOrUpdateEmitDashboard.mockResolvedValue(undefined);
    mockSharedServices.createActivityForUsers.mockResolvedValue(undefined);
    mockSharedServices.getJson.mockResolvedValue(null);
    mockSharedServices.setJson.mockResolvedValue(undefined);
    mockSharedServices.deleteKeys.mockResolvedValue(1);
    mockSharedServices.invalidateUserCaches.mockResolvedValue(undefined);
    mockSharedServices.invalidateTaskCaches.mockResolvedValue(undefined);
});

describe("Task Service (task.service.ts)", () => {
    describe("resolveTaskPermissions", () => {
        it("grants full permissions to the task owner", async () => {
            const perms = await service.resolveTaskPermissions(
                { createdBy: USER_ID, team: null },
                USER_ID,
            );

            expect(perms).toEqual({ isOwner: true, canEdit: true, hasAccess: true });
            expect(mockTeamModel.findById).not.toHaveBeenCalled();
        });

        it("denies access to non-owner when task has no team", async () => {
            const perms = await service.resolveTaskPermissions(
                { createdBy: USER_ID, team: null },
                OTHER_USER_ID,
            );

            expect(perms).toEqual({ isOwner: false, canEdit: false, hasAccess: false });
        });

        it("denies access when team does not exist", async () => {
            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve(null));

            const perms = await service.resolveTaskPermissions(
                { createdBy: USER_ID, team: TEAM_ID },
                OTHER_USER_ID,
            );

            expect(perms).toEqual({ isOwner: false, canEdit: false, hasAccess: false });
        });

        it("denies access when user is neither team owner nor member", async () => {
            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve({
                owner: TEAM_OWNER_ID,
                members: [{ user: MEMBER_ID, role: "Editor" }],
            }));

            const perms = await service.resolveTaskPermissions(
                { createdBy: USER_ID, team: TEAM_ID },
                OTHER_USER_ID,
            );

            expect(perms).toEqual({ isOwner: false, canEdit: false, hasAccess: false });
        });

        it("grants edit access to team owner", async () => {
            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve({
                owner: TEAM_OWNER_ID,
                members: [],
            }));

            const perms = await service.resolveTaskPermissions(
                { createdBy: USER_ID, team: TEAM_ID },
                TEAM_OWNER_ID,
            );

            expect(perms).toEqual({ isOwner: false, canEdit: true, hasAccess: true });
        });

        it("grants edit access to Editor member and read-only access to Viewer member", async () => {
            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve({
                owner: TEAM_OWNER_ID,
                members: [{ user: MEMBER_ID, role: "Editor" }],
            }));

            const editorPerms = await service.resolveTaskPermissions(
                { createdBy: USER_ID, team: TEAM_ID },
                MEMBER_ID,
            );
            expect(editorPerms).toEqual({ isOwner: false, canEdit: true, hasAccess: true });

            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve({
                owner: TEAM_OWNER_ID,
                members: [{ user: MEMBER_ID, role: "Viewer" }],
            }));

            const viewerPerms = await service.resolveTaskPermissions(
                { createdBy: USER_ID, team: TEAM_ID },
                MEMBER_ID,
            );
            expect(viewerPerms).toEqual({ isOwner: false, canEdit: false, hasAccess: true });
        });
    });

    describe("createTask", () => {
        it("creates an in-progress task inside a transaction, updates dashboard, logs activity, and clears cache", async () => {
            const createdDoc = { _id: TASK_ID, title: "Build API", status: "In Progress" };
            mockTaskModel.create.mockResolvedValueOnce([createdDoc]);

            const result = await service.createTask(USER_ID, {
                title: "Build API",
                content: "# Notes",
                status: "In Progress",
            });

            expect(mockSharedServices.transactionRunService).toHaveBeenCalledTimes(1);
            expect(mockTaskModel.create).toHaveBeenCalledWith(
                [
                    {
                        title: "Build API",
                        content: "# Notes",
                        status: "In Progress",
                        createdBy: USER_ID,
                    },
                ],
                { session: { id: "session-1" } },
            );
            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith({
                userId: USER_ID,
                stats: { inProgress: 1, completed: 0 },
                recentTask: { title: "Build API", status: "In Progress" },
                recentActivity: { text: 'You created "Build API"' },
                session: { id: "session-1" },
            });
            expect(mockSharedServices.createActivityForUsers).toHaveBeenCalledWith({
                userIds: [USER_ID],
                actorId: USER_ID,
                type: "task_created",
                text: 'created "Build API"',
            });
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(USER_ID);
            expect(mockSharedServices.deleteKeys).toHaveBeenCalledWith(`task:${USER_ID}`);
            expect(result).toEqual({
                _id: TASK_ID,
                title: "Build API",
                status: "In Progress",
            });
        });

        it("increments completed counter when created with Complete status", async () => {
            mockTaskModel.create.mockResolvedValueOnce([
                { _id: TASK_ID, title: "Done task", status: "Complete" },
            ]);

            await service.createTask(USER_ID, {
                title: "Done task",
                status: "Complete",
            });

            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith(
                expect.objectContaining({
                    stats: { inProgress: 0, completed: 1 },
                }),
            );
        });

        it("propagates transaction errors", async () => {
            mockSharedServices.transactionRunService.mockRejectedValueOnce(new Error("DB write failed"));

            await expect(
                service.createTask(USER_ID, { title: "Fail", status: "Pending" }),
            ).rejects.toThrow("DB write failed");
        });
    });

    describe("updateTask", () => {
        it("throws 404 when task does not exist", async () => {
            mockTaskModel.findById.mockResolvedValueOnce(null);

            await expect(
                service.updateTask(USER_ID, TASK_ID, { title: "New" }),
            ).rejects.toMatchObject({ statusCode: 404, message: "Task not found" });
        });

        it("throws 403 when user does not have edit permission", async () => {
            mockTaskModel.findById.mockResolvedValueOnce({
                _id: TASK_ID,
                createdBy: OTHER_USER_ID,
                team: null,
                status: "Pending",
                title: "Private",
            });

            await expect(
                service.updateTask(USER_ID, TASK_ID, { title: "Hijack" }),
            ).rejects.toMatchObject({
                statusCode: 403,
                message: "You do not have permission to edit this task",
            });
        });

        it("throws 403 when a non-owner Editor tries to change team sharing", async () => {
            mockTaskModel.findById.mockResolvedValueOnce({
                _id: TASK_ID,
                createdBy: OTHER_USER_ID,
                team: TEAM_ID,
                status: "Pending",
                title: "Shared",
            });
            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve({
                owner: TEAM_OWNER_ID,
                members: [{ user: USER_ID, role: "Editor" }],
            }));

            await expect(
                service.updateTask(USER_ID, TASK_ID, { team: null }),
            ).rejects.toMatchObject({
                statusCode: 403,
                message: "Only the task creator can change sharing",
            });
        });

        it("updates status, adjusts dashboard deltas, logs task_completed, and invalidates caches", async () => {
            const taskState: Record<string, unknown> = {
                _id: TASK_ID,
                createdBy: USER_ID,
                team: null,
                title: "Task to finish",
                status: "In Progress",
            };
            taskState.save = jest.fn(async () => ({
                ...taskState,
                toObject: () => ({
                    _id: TASK_ID,
                    createdBy: USER_ID,
                    team: null,
                    title: taskState.title,
                    status: taskState.status,
                }),
            }));

            mockTaskModel.findById.mockResolvedValueOnce(taskState);
            mockAccountModel.findById.mockReturnValueOnce(makeSelectQuery({ username: "Alice" }));

            const result = await service.updateTask(USER_ID, TASK_ID, {
                status: "Complete",
            });

            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith({
                userId: USER_ID,
                stats: { inProgress: -1, completed: 1 },
            });
            expect(mockSharedServices.createActivityForUsers).toHaveBeenCalledWith({
                userIds: [USER_ID],
                actorId: USER_ID,
                type: "task_completed",
                text: 'updated "Task to finish"',
            });
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(USER_ID);
            expect(mockSharedServices.invalidateTaskCaches).toHaveBeenCalledWith(TASK_ID);
            expect(result).toEqual({
                message: "Task updated successfully",
                task: {
                    _id: TASK_ID,
                    createdBy: USER_ID,
                    team: null,
                    title: "Task to finish",
                    status: "Complete",
                },
            });
        });

        it("shares a task with a new team, updates shared counts, creates activity, and notifies recipients", async () => {
            const newTeamObjId = new mongoose.Types.ObjectId(NEW_TEAM_ID);
            const taskState: Record<string, unknown> = {
                _id: TASK_ID,
                createdBy: USER_ID,
                team: null,
                title: "Collaborate",
                status: "Pending",
            };
            taskState.save = jest.fn(async () => ({
                ...taskState,
                toObject: () => ({
                    _id: TASK_ID,
                    createdBy: USER_ID,
                    team: taskState.team,
                    title: "Collaborate",
                    status: "Pending",
                }),
            }));

            const teamDoc = {
                owner: TEAM_OWNER_ID,
                members: [{ user: MEMBER_ID, role: "Editor" }],
            };

            mockTaskModel.findById.mockResolvedValueOnce(taskState);
            mockAccountModel.findById.mockReturnValueOnce(makeSelectQuery({ username: "Alice" }));
            // getSharedUserIds
            mockTeamModel.findById.mockReturnValueOnce(makeSelectQuery(teamDoc));
            // notify lookup
            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve(teamDoc));

            await service.updateTask(USER_ID, TASK_ID, { team: newTeamObjId });

            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith({
                userId: TEAM_OWNER_ID,
                stats: { shared: 1 },
            });
            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith({
                userId: MEMBER_ID,
                stats: { shared: 1 },
            });
            expect(mockSharedServices.createActivityForUsers).toHaveBeenCalledWith({
                userIds: [USER_ID, TEAM_OWNER_ID, MEMBER_ID],
                actorId: USER_ID,
                type: "task_shared",
                text: 'shared "Collaborate" with a team',
            });
            expect(mockSharedServices.createAndEmitNotification).toHaveBeenCalledWith({
                userId: TEAM_OWNER_ID,
                type: "share",
                text: 'Alice shared "Collaborate" with you',
            });
            expect(mockSharedServices.createAndEmitNotification).toHaveBeenCalledWith({
                userId: MEMBER_ID,
                type: "share",
                text: 'Alice shared "Collaborate" with you',
            });
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(TEAM_OWNER_ID);
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(MEMBER_ID);
        });

        it("unshares a task, decrements shared counts, and logs task_unshared", async () => {
            const taskState: Record<string, unknown> = {
                _id: TASK_ID,
                createdBy: USER_ID,
                team: TEAM_ID,
                title: "Now private",
                status: "Pending",
            };
            taskState.save = jest.fn(async () => ({
                ...taskState,
                toObject: () => ({
                    _id: TASK_ID,
                    createdBy: USER_ID,
                    team: null,
                    title: "Now private",
                    status: "Pending",
                }),
            }));

            mockTaskModel.findById.mockResolvedValueOnce(taskState);
            mockAccountModel.findById.mockReturnValueOnce(makeSelectQuery({ username: "Alice" }));
            mockTeamModel.findById.mockReturnValueOnce(
                makeSelectQuery({
                    owner: TEAM_OWNER_ID,
                    members: [{ user: MEMBER_ID, role: "Viewer" }],
                }),
            );

            await service.updateTask(USER_ID, TASK_ID, { team: null });

            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith({
                userId: TEAM_OWNER_ID,
                stats: { shared: -1 },
            });
            expect(mockSharedServices.createActivityForUsers).toHaveBeenCalledWith({
                userIds: [USER_ID, TEAM_OWNER_ID, MEMBER_ID],
                actorId: USER_ID,
                type: "task_unshared",
                text: 'stopped sharing "Now private"',
            });
            expect(mockSharedServices.createAndEmitNotification).not.toHaveBeenCalled();
        });

        it("notifies creator and teammates when an Editor updates an already-shared task and survives notification failures", async () => {
            const teamDoc = {
                owner: TEAM_OWNER_ID,
                members: [
                    { user: USER_ID, role: "Editor" },
                    { user: MEMBER_ID, role: "Viewer" },
                ],
            };
            const taskState: Record<string, unknown> = {
                _id: TASK_ID,
                createdBy: OTHER_USER_ID,
                team: TEAM_ID,
                title: "Shared Spec",
                status: "Pending",
            };
            taskState.save = jest.fn(async () => ({
                ...taskState,
                toObject: () => ({
                    _id: TASK_ID,
                    createdBy: OTHER_USER_ID,
                    team: TEAM_ID,
                    title: taskState.title,
                    status: "Pending",
                }),
            }));

            mockTaskModel.findById.mockResolvedValueOnce(taskState);
            // resolveTaskPermissions
            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve(teamDoc));
            mockAccountModel.findById.mockReturnValueOnce(makeSelectQuery({ username: "Bob" }));
            // getSharedUserIds
            mockTeamModel.findById.mockReturnValueOnce(makeSelectQuery(teamDoc));
            // notify lookup
            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve(teamDoc));
            mockSharedServices.createAndEmitNotification.mockRejectedValueOnce(new Error("Socket down"));

            const result = await service.updateTask(USER_ID, TASK_ID, { title: "Shared Spec v2" });

            expect(result.message).toBe("Task updated successfully");
            expect(mockSharedServices.createAndEmitNotification).toHaveBeenCalledWith({
                userId: OTHER_USER_ID,
                type: "update",
                text: 'Bob updated "Shared Spec v2"',
            });
            expect(mockSharedServices.createAndEmitNotification).toHaveBeenCalledWith({
                userId: TEAM_OWNER_ID,
                type: "update",
                text: 'Bob updated "Shared Spec v2"',
            });
            expect(mockSharedServices.createAndEmitNotification).toHaveBeenCalledWith({
                userId: MEMBER_ID,
                type: "update",
                text: 'Bob updated "Shared Spec v2"',
            });
            expect(mockLogger.error).toHaveBeenCalled();
        });
    });

    describe("getTasks", () => {
        it("returns cached tasks immediately when cache hits", async () => {
            const cached = [{ _id: TASK_ID, title: "Cached" }];
            mockSharedServices.getJson.mockResolvedValueOnce(cached);

            const result = await service.getTasks(USER_ID, {
                status: "all",
                sort: "latest",
                scope: "all",
            });

            expect(result).toEqual(cached);
            expect(mockTeamModel.find).not.toHaveBeenCalled();
            expect(mockTaskModel.find).not.toHaveBeenCalled();
        });

        it("queries local tasks with status filter and oldest sort, then caches results", async () => {
            const tasks = [{ _id: TASK_ID, title: "Old task", status: "Pending" }];
            mockTeamModel.find.mockReturnValueOnce(makeSelectQuery([{ _id: TEAM_ID }]));
            const sortQuery = makeSortQuery(tasks);
            mockTaskModel.find.mockReturnValueOnce(sortQuery);

            const result = await service.getTasks(USER_ID, {
                status: "pending",
                sort: "oldest",
                scope: "local",
            });

            expect(mockTaskModel.find).toHaveBeenCalledWith({
                createdBy: USER_ID,
                team: null,
                status: "Pending",
            });
            expect(sortQuery.sort).toHaveBeenCalledWith({ updatedAt: 1, createdAt: 1 });
            expect(mockSharedServices.setJson).toHaveBeenCalledWith(
                `tasks:${USER_ID}:pending:oldest:local`,
                tasks,
                60,
            );
            expect(result).toEqual(tasks);
        });

        it("queries shared tasks across user teams", async () => {
            mockTeamModel.find.mockReturnValueOnce(makeSelectQuery([{ _id: TEAM_ID }]));
            const sortQuery = makeSortQuery([]);
            mockTaskModel.find.mockReturnValueOnce(sortQuery);

            await service.getTasks(USER_ID, {
                status: "all",
                sort: "latest",
                scope: "shared",
            });

            expect(mockTaskModel.find).toHaveBeenCalledWith({
                team: { $in: [TEAM_ID] },
            });
            expect(sortQuery.sort).toHaveBeenCalledWith({ updatedAt: -1, createdAt: -1 });
        });
    });

    describe("getTaskById", () => {
        it("returns cached task when cache hits", async () => {
            const cached = { _id: TASK_ID, title: "Cached", isOwner: true, canEdit: true };
            mockSharedServices.getJson.mockResolvedValueOnce(cached);

            const result = await service.getTaskById(USER_ID, TASK_ID);

            expect(result).toEqual(cached);
            expect(mockTaskModel.findById).not.toHaveBeenCalled();
        });

        it("throws 404 when task is not found", async () => {
            mockTaskModel.findById.mockResolvedValueOnce(null);

            await expect(service.getTaskById(USER_ID, TASK_ID)).rejects.toMatchObject({
                statusCode: 404,
                message: "Task not found",
            });
        });

        it("throws 403 when user lacks access", async () => {
            mockTaskModel.findById.mockResolvedValueOnce({
                _id: TASK_ID,
                createdBy: OTHER_USER_ID,
                team: null,
            });

            await expect(service.getTaskById(USER_ID, TASK_ID)).rejects.toMatchObject({
                statusCode: 403,
                message: "You do not have access to this task",
            });
        });

        it("returns task with isOwner and canEdit flags and caches it", async () => {
            mockTaskModel.findById.mockResolvedValueOnce({
                _id: TASK_ID,
                createdBy: USER_ID,
                team: null,
                title: "My task",
                toObject: () => ({
                    _id: TASK_ID,
                    createdBy: USER_ID,
                    team: null,
                    title: "My task",
                }),
            });

            const result = await service.getTaskById(USER_ID, TASK_ID);

            expect(result).toEqual({
                _id: TASK_ID,
                createdBy: USER_ID,
                team: null,
                title: "My task",
                isOwner: true,
                canEdit: true,
            });
            expect(mockSharedServices.setJson).toHaveBeenCalledWith(
                `task:${TASK_ID}:${USER_ID}`,
                result,
                60,
            );
        });
    });

    describe("deleteTask", () => {
        it("throws 404 when task is not found or not owned by user", async () => {
            mockTaskModel.findOneAndDelete.mockResolvedValueOnce(null);

            await expect(service.deleteTask(USER_ID, TASK_ID)).rejects.toMatchObject({
                statusCode: 404,
                message: "Task not found",
            });
        });

        it("deletes a shared completed task, decrements dashboards, logs activity, and invalidates caches", async () => {
            mockTaskModel.findOneAndDelete.mockResolvedValueOnce({
                _id: TASK_ID,
                createdBy: USER_ID,
                team: TEAM_ID,
                title: "Old spec",
                status: "Complete",
            });
            mockTeamModel.findById.mockReturnValueOnce(
                makeSelectQuery({
                    owner: TEAM_OWNER_ID,
                    members: [{ user: MEMBER_ID, role: "Editor" }],
                }),
            );

            const result = await service.deleteTask(USER_ID, TASK_ID);

            expect(mockTaskModel.findOneAndDelete).toHaveBeenCalledWith({
                _id: TASK_ID,
                createdBy: USER_ID,
            });
            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith({
                userId: USER_ID,
                stats: { inProgress: 0, completed: -1 },
            });
            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith({
                userId: TEAM_OWNER_ID,
                stats: { shared: -1 },
            });
            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith({
                userId: MEMBER_ID,
                stats: { shared: -1 },
            });
            expect(mockSharedServices.createActivityForUsers).toHaveBeenCalledWith({
                userIds: [USER_ID, TEAM_OWNER_ID, MEMBER_ID],
                actorId: USER_ID,
                type: "task_deleted",
                text: 'deleted "Old spec"',
            });
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(USER_ID);
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(TEAM_OWNER_ID);
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(MEMBER_ID);
            expect(mockSharedServices.invalidateTaskCaches).toHaveBeenCalledWith(TASK_ID);
            expect(result).toEqual({ message: "Task Deleted Successfully" });
        });

        it("decrements inProgress counter when deleting a Pending task", async () => {
            mockTaskModel.findOneAndDelete.mockResolvedValueOnce({
                _id: TASK_ID,
                createdBy: USER_ID,
                team: null,
                title: "Draft",
                status: "Pending",
            });

            await service.deleteTask(USER_ID, TASK_ID);

            expect(mockSharedServices.createOrUpdateEmitDashboard).toHaveBeenCalledWith({
                userId: USER_ID,
                stats: { inProgress: -1, completed: 0 },
            });
        });
    });
});
