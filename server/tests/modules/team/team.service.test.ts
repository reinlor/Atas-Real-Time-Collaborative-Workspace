import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import mongoose from "mongoose";

const OWNER_ID = "65f123456789012345678901";
const MEMBER_ONE_ID = "65f123456789012345678902";
const MEMBER_TWO_ID = "65f123456789012345678903";
const OUTSIDER_ID = "65f123456789012345678904";
const TEAM_ID = "65f123456789012345678920";

const mockTeamModel = {
    create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    findById: jest.fn<(...args: unknown[]) => unknown>(),
    find: jest.fn<(...args: unknown[]) => unknown>(),
    findOneAndDelete: jest.fn<(...args: unknown[]) => unknown>(),
    exists: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};

const mockSharedServices = {
    createAndEmitNotification: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    getJson: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    setJson: jest.fn<(...args: unknown[]) => Promise<void>>(),
    invalidateUserCaches: jest.fn<(...args: unknown[]) => Promise<void>>(),
    invalidateTeamCaches: jest.fn<(...args: unknown[]) => Promise<void>>(),
};

const mockLogger = {
    child: jest.fn(() => mockLogger),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};

jest.unstable_mockModule("../../../src/modules/team/team.model.js", () => ({
    Team: mockTeamModel,
}));
jest.unstable_mockModule("../../../src/shared/services/index.js", () => mockSharedServices);
jest.unstable_mockModule("../../../src/shared/utils/index.js", () => ({
    logger: mockLogger,
    sanitizedError: (err: unknown) => (err instanceof Error ? err.message : String(err)),
}));

const service = await import("../../../src/modules/team/team.service.js");

function makeFindByIdPopulatedQuery(resolvedValue: unknown) {
    const lean = jest.fn<() => Promise<unknown>>().mockResolvedValueOnce(resolvedValue);
    const populate = jest.fn<(...args: unknown[]) => unknown>(() => ({ lean }));
    const select = jest.fn<(...args: unknown[]) => unknown>(() => ({ populate }));
    return { select, populate, lean };
}

function makeTeamListQuery(resolvedValue: unknown) {
    const lean = jest.fn<() => Promise<unknown>>().mockResolvedValueOnce(resolvedValue);
    const sort = jest.fn<(...args: unknown[]) => unknown>(() => ({ lean }));
    const populate = jest.fn<(...args: unknown[]) => unknown>(() => ({ sort }));
    const select = jest.fn<(...args: unknown[]) => unknown>(() => ({ populate }));
    return { select, populate, sort, lean };
}

function makeDeleteQuery(resolvedValue: unknown) {
    const lean = jest.fn<() => Promise<unknown>>().mockResolvedValueOnce(resolvedValue);
    const select = jest.fn<(...args: unknown[]) => unknown>(() => ({ lean }));
    return { select, lean };
}

beforeEach(() => {
    jest.clearAllMocks();
    mockSharedServices.createAndEmitNotification.mockResolvedValue(undefined);
    mockSharedServices.getJson.mockResolvedValue(null);
    mockSharedServices.setJson.mockResolvedValue(undefined);
    mockSharedServices.invalidateUserCaches.mockResolvedValue(undefined);
    mockSharedServices.invalidateTeamCaches.mockResolvedValue(undefined);
});

describe("Team Service (team.service.ts)", () => {
    describe("createTeam", () => {
        it("creates a team, strips owner from members, populates in-place, notifies members, and invalidates caches", async () => {
            const ownerObjId = new mongoose.Types.ObjectId(OWNER_ID);
            const memberOneObjId = new mongoose.Types.ObjectId(MEMBER_ONE_ID);

            const populatedPlain = {
                _id: TEAM_ID,
                name: "Platform Engineering Team",
                owner: { _id: OWNER_ID, username: "owner", email: "owner@example.com" },
                members: [
                    {
                        user: { _id: MEMBER_ONE_ID, username: "alice", email: "alice@example.com" },
                        role: "Editor",
                    },
                ],
                __v: 0,
            };

            const createdDoc = {
                _id: TEAM_ID,
                name: "Platform Engineering Team",
                populate: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValueOnce(undefined),
                toObject: () => ({ ...populatedPlain }),
            };

            mockTeamModel.create.mockResolvedValueOnce(createdDoc);

            const result = await service.createTeam(OWNER_ID, {
                name: "Platform Engineering Team",
                members: [
                    { user: ownerObjId, role: "Editor" },
                    { user: memberOneObjId, role: "Editor" },
                ],
            });

            expect(mockTeamModel.create).toHaveBeenCalledWith({
                name: "Platform Engineering Team",
                owner: OWNER_ID,
                members: [{ user: memberOneObjId, role: "Editor" }],
            });
            expect(createdDoc.populate).toHaveBeenCalledWith([
                { path: "owner", select: "username email" },
                { path: "members.user", select: "username email" },
            ]);
            expect(mockTeamModel.findById).not.toHaveBeenCalled();
            expect(mockSharedServices.createAndEmitNotification).toHaveBeenCalledTimes(1);
            expect(mockSharedServices.createAndEmitNotification).toHaveBeenCalledWith({
                userId: MEMBER_ONE_ID,
                type: "invite",
                text: 'You were added to "Platform Engineering..."',
            });
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(OWNER_ID);
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(MEMBER_ONE_ID);
            expect(result).toEqual({
                message: "Team created successfully",
                team: {
                    _id: TEAM_ID,
                    name: "Platform Engineering Team",
                    owner: { _id: OWNER_ID, username: "owner", email: "owner@example.com" },
                    members: [
                        {
                            user: {
                                _id: MEMBER_ONE_ID,
                                username: "alice",
                                email: "alice@example.com",
                            },
                            role: "Editor",
                        },
                    ],
                },
            });
            expect("__v" in (result.team as unknown as Record<string, unknown>)).toBe(false);
        });

        it("survives notification failures and logs them", async () => {
            const memberOneObjId = new mongoose.Types.ObjectId(MEMBER_ONE_ID);
            const createdDoc = {
                _id: TEAM_ID,
                name: "Alpha",
                populate: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValueOnce(undefined),
                toObject: () => ({
                    _id: TEAM_ID,
                    name: "Alpha",
                    owner: OWNER_ID,
                    members: [{ user: MEMBER_ONE_ID, role: "Viewer" }],
                }),
            };

            mockTeamModel.create.mockResolvedValueOnce(createdDoc);
            mockSharedServices.createAndEmitNotification.mockRejectedValueOnce(
                new Error("Socket unavailable"),
            );

            const result = await service.createTeam(OWNER_ID, {
                name: "Alpha",
                members: [{ user: memberOneObjId, role: "Viewer" }],
            });

            expect(result.message).toBe("Team created successfully");
            expect(mockLogger.error).toHaveBeenCalled();
        });
    });

    describe("findTeamById", () => {
        const populatedTeam = {
            _id: TEAM_ID,
            name: "Core",
            owner: { _id: OWNER_ID, username: "owner", email: "owner@example.com" },
            members: [
                {
                    user: { _id: MEMBER_ONE_ID, username: "alice", email: "alice@example.com" },
                    role: "Viewer",
                },
            ],
        };

        it("returns cached team when cache hits and user has access", async () => {
            mockSharedServices.getJson.mockResolvedValueOnce(populatedTeam);

            const result = await service.findTeamById(MEMBER_ONE_ID, TEAM_ID);

            expect(result).toEqual(populatedTeam);
            expect(mockTeamModel.findById).not.toHaveBeenCalled();
        });

        it("throws 403 when cache hits but user is not owner or member", async () => {
            mockSharedServices.getJson.mockResolvedValueOnce(populatedTeam);

            await expect(service.findTeamById(OUTSIDER_ID, TEAM_ID)).rejects.toMatchObject({
                statusCode: 403,
                message: "You do not have access to this team",
            });
        });

        it("throws 404 when team does not exist", async () => {
            mockTeamModel.findById.mockReturnValueOnce(makeFindByIdPopulatedQuery(null));

            await expect(service.findTeamById(OWNER_ID, TEAM_ID)).rejects.toMatchObject({
                statusCode: 404,
                message: "Team not found",
            });
        });

        it("throws 403 and does not warm cache when DB team is accessed by outsider", async () => {
            mockTeamModel.findById.mockReturnValueOnce(makeFindByIdPopulatedQuery(populatedTeam));

            await expect(service.findTeamById(OUTSIDER_ID, TEAM_ID)).rejects.toMatchObject({
                statusCode: 403,
                message: "You do not have access to this team",
            });
            expect(mockSharedServices.setJson).not.toHaveBeenCalled();
        });

        it("loads lean populated team, caches it, and returns it to the owner", async () => {
            const query = makeFindByIdPopulatedQuery(populatedTeam);
            mockTeamModel.findById.mockReturnValueOnce(query);

            const result = await service.findTeamById(OWNER_ID, TEAM_ID);

            expect(query.select).toHaveBeenCalledWith("-__v");
            expect(query.populate).toHaveBeenCalledWith([
                { path: "owner", select: "username email" },
                { path: "members.user", select: "username email" },
            ]);
            expect(query.lean).toHaveBeenCalledTimes(1);
            expect(mockSharedServices.setJson).toHaveBeenCalledWith(
                `team:${TEAM_ID}`,
                populatedTeam,
                60,
            );
            expect(result).toEqual(populatedTeam);
        });
    });

    describe("getUserTeams", () => {
        it("returns cached teams immediately on cache hit", async () => {
            const cached = { count: 1, teams: [{ _id: TEAM_ID, name: "Core" }] };
            mockSharedServices.getJson.mockResolvedValueOnce(cached);

            const result = await service.getUserTeams(OWNER_ID);

            expect(result).toEqual(cached);
            expect(mockTeamModel.find).not.toHaveBeenCalled();
        });

        it("queries teams using $or, select(-__v), populate, sort({ createdAt: -1 }), lean, and caches result", async () => {
            const teams = [{ _id: TEAM_ID, name: "Core", owner: OWNER_ID, members: [] }];
            const listQuery = makeTeamListQuery(teams);
            mockTeamModel.find.mockReturnValueOnce(listQuery);

            const result = await service.getUserTeams(OWNER_ID);

            expect(mockTeamModel.find).toHaveBeenCalledWith({
                $or: [{ owner: OWNER_ID }, { "members.user": OWNER_ID }],
            });
            expect(listQuery.select).toHaveBeenCalledWith("-__v");
            expect(listQuery.populate).toHaveBeenCalledWith([
                { path: "owner", select: "username email" },
                { path: "members.user", select: "username email" },
            ]);
            expect(listQuery.sort).toHaveBeenCalledWith({ createdAt: -1 });
            expect(listQuery.lean).toHaveBeenCalledTimes(1);
            expect(mockSharedServices.setJson).toHaveBeenCalledWith(
                `teams:${OWNER_ID}`,
                { count: 1, teams },
                60,
            );
            expect(result).toEqual({ count: 1, teams });
        });
    });

    describe("updateTeam", () => {
        it("throws 404 when team does not exist", async () => {
            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve(null));

            await expect(
                service.updateTeam(OWNER_ID, TEAM_ID, { name: "Renamed" }),
            ).rejects.toMatchObject({
                statusCode: 404,
                message: "Team not found",
            });
        });

        it("throws 403 when non-owner tries to update team", async () => {
            mockTeamModel.findById.mockReturnValueOnce(
                Promise.resolve({
                    _id: TEAM_ID,
                    owner: new mongoose.Types.ObjectId(OWNER_ID),
                    members: [],
                }),
            );

            await expect(
                service.updateTeam(MEMBER_ONE_ID, TEAM_ID, { name: "Hijack" }),
            ).rejects.toMatchObject({
                statusCode: 403,
                message: "Unauthorized: Only the team owner can update this team",
            });
        });

        it("updates name and members, populates in-place, notifies added/role-changed members, and invalidates affected caches", async () => {
            const ownerObjId = new mongoose.Types.ObjectId(OWNER_ID);
            const memberOneObjId = new mongoose.Types.ObjectId(MEMBER_ONE_ID);
            const memberTwoObjId = new mongoose.Types.ObjectId(MEMBER_TWO_ID);

            const teamDoc: Record<string, unknown> = {
                _id: TEAM_ID,
                name: "Old Name",
                owner: ownerObjId,
                members: [{ user: memberOneObjId, role: "Editor" }],
            };

            const savedDoc: Record<string, unknown> & {
                populate: jest.Mock<(...args: unknown[]) => Promise<unknown>>;
            } = {
                ...teamDoc,
                populate: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValueOnce(undefined),
                toObject: () => ({
                    _id: TEAM_ID,
                    name: teamDoc.name,
                    owner: { _id: OWNER_ID, username: "owner", email: "owner@example.com" },
                    members: [
                        {
                            user: { _id: MEMBER_ONE_ID, username: "alice", email: "alice@example.com" },
                            role: "Viewer",
                        },
                        {
                            user: { _id: MEMBER_TWO_ID, username: "bob", email: "bob@example.com" },
                            role: "Editor",
                        },
                    ],
                    __v: 1,
                }),
            };

            teamDoc.save = jest.fn(async () => {
                savedDoc.name = teamDoc.name;
                return savedDoc;
            });

            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve(teamDoc));

            const result = await service.updateTeam(OWNER_ID, TEAM_ID, {
                name: "New Team Name",
                members: [
                    { user: ownerObjId, role: "Editor" },
                    { user: memberOneObjId, role: "Viewer" },
                    { user: memberTwoObjId, role: "Editor" },
                ],
            });

            expect(teamDoc.name).toBe("New Team Name");
            expect(teamDoc.members).toEqual([
                { user: memberOneObjId, role: "Viewer" },
                { user: memberTwoObjId, role: "Editor" },
            ]);
            expect(mockTeamModel.findById).toHaveBeenCalledTimes(1);
            expect(savedDoc.populate).toHaveBeenCalledTimes(1);
            expect(mockSharedServices.createAndEmitNotification).toHaveBeenCalledWith({
                userId: MEMBER_ONE_ID,
                type: "role",
                text: 'Your role on "New Team Name" was changed to Viewer',
            });
            expect(mockSharedServices.createAndEmitNotification).toHaveBeenCalledWith({
                userId: MEMBER_TWO_ID,
                type: "invite",
                text: 'You were added to "New Team Name"',
            });
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(OWNER_ID);
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(MEMBER_ONE_ID);
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(MEMBER_TWO_ID);
            expect(mockSharedServices.invalidateTeamCaches).toHaveBeenCalledWith(TEAM_ID);
            expect(result.message).toBe("Team updated successfully");
            expect("__v" in (result.team as unknown as Record<string, unknown>)).toBe(false);
        });

        it("invalidates removed member caches without notifying them when removing a member", async () => {
            const ownerObjId = new mongoose.Types.ObjectId(OWNER_ID);
            const memberOneObjId = new mongoose.Types.ObjectId(MEMBER_ONE_ID);

            const teamDoc: Record<string, unknown> = {
                _id: TEAM_ID,
                name: "Core",
                owner: ownerObjId,
                members: [{ user: memberOneObjId, role: "Editor" }],
            };
            const savedDoc = {
                _id: TEAM_ID,
                name: "Core",
                populate: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValueOnce(undefined),
                toObject: () => ({
                    _id: TEAM_ID,
                    name: "Core",
                    owner: OWNER_ID,
                    members: [],
                }),
            };
            teamDoc.save = jest.fn(async () => savedDoc);

            mockTeamModel.findById.mockReturnValueOnce(Promise.resolve(teamDoc));

            await service.updateTeam(OWNER_ID, TEAM_ID, { members: [] });

            expect(mockSharedServices.createAndEmitNotification).not.toHaveBeenCalled();
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(OWNER_ID);
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(MEMBER_ONE_ID);
            expect(mockSharedServices.invalidateTeamCaches).toHaveBeenCalledWith(TEAM_ID);
        });
    });

    describe("deleteTeam", () => {
        it("atomically deletes owned team in a single DB query and invalidates caches", async () => {
            const deleteQuery = makeDeleteQuery({
                _id: TEAM_ID,
                members: [{ user: MEMBER_ONE_ID }, { user: MEMBER_TWO_ID }],
            });
            mockTeamModel.findOneAndDelete.mockReturnValueOnce(deleteQuery);

            const result = await service.deleteTeam(OWNER_ID, TEAM_ID);

            expect(mockTeamModel.findOneAndDelete).toHaveBeenCalledWith({
                _id: TEAM_ID,
                owner: OWNER_ID,
            });
            expect(deleteQuery.select).toHaveBeenCalledWith("members.user");
            expect(deleteQuery.lean).toHaveBeenCalledTimes(1);
            expect(mockTeamModel.exists).not.toHaveBeenCalled();
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(OWNER_ID);
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(MEMBER_ONE_ID);
            expect(mockSharedServices.invalidateUserCaches).toHaveBeenCalledWith(MEMBER_TWO_ID);
            expect(mockSharedServices.invalidateTeamCaches).toHaveBeenCalledWith(TEAM_ID);
            expect(result).toEqual({ message: "Team deleted successfully" });
        });

        it("throws 403 when team exists but requester is not the owner", async () => {
            mockTeamModel.findOneAndDelete.mockReturnValueOnce(makeDeleteQuery(null));
            mockTeamModel.exists.mockResolvedValueOnce({ _id: TEAM_ID });

            await expect(service.deleteTeam(MEMBER_ONE_ID, TEAM_ID)).rejects.toMatchObject({
                statusCode: 403,
                message: "Unauthorized: Only the team owner can delete this team",
            });
            expect(mockSharedServices.invalidateTeamCaches).not.toHaveBeenCalled();
        });

        it("throws 404 when team does not exist", async () => {
            mockTeamModel.findOneAndDelete.mockReturnValueOnce(makeDeleteQuery(null));
            mockTeamModel.exists.mockResolvedValueOnce(null);

            await expect(service.deleteTeam(OWNER_ID, TEAM_ID)).rejects.toMatchObject({
                statusCode: 404,
                message: "Team not found",
            });
            expect(mockSharedServices.invalidateTeamCaches).not.toHaveBeenCalled();
        });
    });
});
