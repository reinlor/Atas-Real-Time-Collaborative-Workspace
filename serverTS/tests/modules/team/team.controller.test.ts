import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import type { Request, Response, NextFunction } from "express";

const USER_ID = "65f123456789012345678901";
const MEMBER_ID = "65f123456789012345678902";
const TEAM_ID = "65f123456789012345678920";

const mockTeamService = {
    createTeam: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    updateTeam: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    findTeamById: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    getUserTeams: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    deleteTeam: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};

jest.unstable_mockModule("../../../src/modules/team/team.service.js", () => mockTeamService);

const controller = await import("../../../src/modules/team/team.controller.js");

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

describe("Team Controller (team.controller.ts)", () => {
    describe("createTeam", () => {
        it("returns 401 when req.user is missing", async () => {
            const req = { body: { name: "Alpha" } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTeam(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "UNAUTHORIZED", message: "Authentication required" },
            });
            expect(mockTeamService.createTeam).not.toHaveBeenCalled();
        });

        it("returns 400 when user ID is invalid", async () => {
            const req = {
                user: { id: "bad-id" },
                body: { name: "Alpha" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTeam(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid user ID format" },
            });
        });

        it("returns 400 when payload fails validation", async () => {
            const req = {
                user: { id: USER_ID },
                body: { name: "   " },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTeam(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Team name is required" },
            });
            expect(mockTeamService.createTeam).not.toHaveBeenCalled();
        });

        it("returns 201 with created team in success envelope", async () => {
            const payload = {
                message: "Team created successfully",
                team: { _id: TEAM_ID, name: "Alpha", owner: USER_ID, members: [] },
            };
            mockTeamService.createTeam.mockResolvedValueOnce(payload);

            const req = {
                user: { id: USER_ID },
                body: { name: "Alpha" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTeam(req, res, next);

            expect(mockTeamService.createTeam).toHaveBeenCalledWith(USER_ID, {
                name: "Alpha",
                members: [],
            });
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: payload,
            });
            expect(next).not.toHaveBeenCalled();
        });

        it("forwards service errors to next", async () => {
            const err = new Error("DB error");
            mockTeamService.createTeam.mockRejectedValueOnce(err);

            const req = {
                user: { id: USER_ID },
                body: { name: "Alpha" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.createTeam(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe("updateTeam", () => {
        it("returns 401 when req.user is missing", async () => {
            const req = { params: { teamId: TEAM_ID }, body: { name: "Beta" } } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTeam(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
        });

        it("returns 400 when teamId is invalid", async () => {
            const req = {
                user: { id: USER_ID },
                params: { teamId: "invalid-id" },
                body: { name: "Beta" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTeam(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid team ID format" },
            });
        });

        it("returns 400 when update payload is empty", async () => {
            const req = {
                user: { id: USER_ID },
                params: { teamId: TEAM_ID },
                body: {},
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTeam(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: {
                    code: "BAD_REQUEST",
                    message: "At least one field (name or members) must be provided",
                },
            });
        });

        it("returns 200 with updated team in success envelope", async () => {
            const payload = {
                message: "Team updated successfully",
                team: {
                    _id: TEAM_ID,
                    name: "Beta",
                    owner: USER_ID,
                    members: [{ user: MEMBER_ID, role: "Viewer" }],
                },
            };
            mockTeamService.updateTeam.mockResolvedValueOnce(payload);

            const req = {
                user: { id: USER_ID },
                params: { teamId: TEAM_ID },
                body: { name: "Beta" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTeam(req, res, next);

            expect(mockTeamService.updateTeam).toHaveBeenCalledWith(USER_ID, TEAM_ID, {
                name: "Beta",
            });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: payload,
            });
        });

        it("forwards service errors to next", async () => {
            const err = new Error("Forbidden");
            mockTeamService.updateTeam.mockRejectedValueOnce(err);

            const req = {
                user: { id: USER_ID },
                params: { teamId: TEAM_ID },
                body: { name: "Beta" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.updateTeam(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe("findTeamById", () => {
        it("returns 401 when req.user is missing", async () => {
            const req = { params: { teamId: TEAM_ID } } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.findTeamById(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
        });

        it("returns 400 when teamId is invalid", async () => {
            const req = {
                user: { id: USER_ID },
                params: { teamId: "bad" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.findTeamById(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid team ID format" },
            });
        });

        it("returns 200 with team in success envelope", async () => {
            const team = { _id: TEAM_ID, name: "Alpha", owner: USER_ID, members: [] };
            mockTeamService.findTeamById.mockResolvedValueOnce(team);

            const req = {
                user: { id: USER_ID },
                params: { teamId: TEAM_ID },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.findTeamById(req, res, next);

            expect(mockTeamService.findTeamById).toHaveBeenCalledWith(USER_ID, TEAM_ID);
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: team,
            });
        });
    });

    describe("getUserTeams", () => {
        it("returns 401 when req.user is missing", async () => {
            const req = {} as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getUserTeams(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
        });

        it("returns 400 when user ID is invalid", async () => {
            const req = { user: { id: "bad-id" } } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getUserTeams(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid user ID format" },
            });
        });

        it("returns 200 with count and teams in success envelope", async () => {
            const payload = {
                count: 1,
                teams: [{ _id: TEAM_ID, name: "Alpha", owner: USER_ID, members: [] }],
            };
            mockTeamService.getUserTeams.mockResolvedValueOnce(payload);

            const req = { user: { id: USER_ID } } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getUserTeams(req, res, next);

            expect(mockTeamService.getUserTeams).toHaveBeenCalledWith(USER_ID);
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: payload,
            });
        });
    });

    describe("deleteTeam", () => {
        it("returns 400 when teamId is invalid", async () => {
            const req = {
                user: { id: USER_ID },
                params: { teamId: "bad" },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.deleteTeam(req, res, next);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: { code: "BAD_REQUEST", message: "Invalid team ID format" },
            });
        });

        it("returns 200 with deletion confirmation in success envelope", async () => {
            mockTeamService.deleteTeam.mockResolvedValueOnce({
                message: "Team deleted successfully",
            });

            const req = {
                user: { id: USER_ID },
                params: { teamId: TEAM_ID },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.deleteTeam(req, res, next);

            expect(mockTeamService.deleteTeam).toHaveBeenCalledWith(USER_ID, TEAM_ID);
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: { message: "Team deleted successfully" },
            });
        });

        it("forwards service errors to next", async () => {
            const err = new Error("Not found");
            mockTeamService.deleteTeam.mockRejectedValueOnce(err);

            const req = {
                user: { id: USER_ID },
                params: { teamId: TEAM_ID },
            } as unknown as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.deleteTeam(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });
});
