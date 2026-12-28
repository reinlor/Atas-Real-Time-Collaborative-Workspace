import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import express from "express";
import request from "supertest";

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

jest.unstable_mockModule("../../../src/modules/team/team.service.js", () => mockTeamService);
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

describe("Team Routes (team.routes.ts)", () => {
    it("POST /api/team/create creates a team and returns 201", async () => {
        const created = {
            message: "Team created successfully",
            team: { _id: TEAM_ID, name: "Engineering", owner: USER_ID, members: [] },
        };
        mockTeamService.createTeam.mockResolvedValueOnce(created);

        const res = await request(app)
            .post("/api/team/create")
            .send({ name: "Engineering" });

        expect(res.status).toBe(201);
        expect(res.body).toEqual({
            success: true,
            data: created,
        });
    });

    it("POST /api/team/create returns 400 error envelope when name is missing", async () => {
        const res = await request(app).post("/api/team/create").send({});

        expect(res.status).toBe(400);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: "BAD_REQUEST",
                message: "Team name is required",
            },
        });
    });

    it("PATCH /api/team/update/:teamId updates a team and returns 200", async () => {
        const updated = {
            message: "Team updated successfully",
            team: {
                _id: TEAM_ID,
                name: "Platform",
                owner: USER_ID,
                members: [{ user: MEMBER_ID, role: "Editor" }],
            },
        };
        mockTeamService.updateTeam.mockResolvedValueOnce(updated);

        const res = await request(app)
            .patch(`/api/team/update/${TEAM_ID}`)
            .send({
                name: "Platform",
                members: [{ user: MEMBER_ID, role: "Editor" }],
            });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: updated,
        });
    });

    it("PATCH /api/team/update/:teamId propagates 403 AppError through errorHandler", async () => {
        mockTeamService.updateTeam.mockRejectedValueOnce(
            new AppError("Unauthorized: Only the team owner can update this team", 403),
        );

        const res = await request(app)
            .patch(`/api/team/update/${TEAM_ID}`)
            .send({ name: "Unauthorized" });

        expect(res.status).toBe(403);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: "FORBIDDEN",
                message: "Unauthorized: Only the team owner can update this team",
            },
        });
    });

    it("GET /api/team/get returns 200 with count and teams list", async () => {
        const payload = {
            count: 1,
            teams: [{ _id: TEAM_ID, name: "Engineering", owner: USER_ID, members: [] }],
        };
        mockTeamService.getUserTeams.mockResolvedValueOnce(payload);

        const res = await request(app).get("/api/team/get");

        expect(mockTeamService.getUserTeams).toHaveBeenCalledWith(USER_ID);
        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: payload,
        });
    });

    it("GET /api/team/get/:teamId returns 200 with team detail", async () => {
        const team = { _id: TEAM_ID, name: "Engineering", owner: USER_ID, members: [] };
        mockTeamService.findTeamById.mockResolvedValueOnce(team);

        const res = await request(app).get(`/api/team/get/${TEAM_ID}`);

        expect(mockTeamService.findTeamById).toHaveBeenCalledWith(USER_ID, TEAM_ID);
        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: team,
        });
    });

    it("GET /api/team/get/:teamId propagates 404 AppError through errorHandler", async () => {
        mockTeamService.findTeamById.mockRejectedValueOnce(new AppError("Team not found", 404));

        const res = await request(app).get(`/api/team/get/${TEAM_ID}`);

        expect(res.status).toBe(404);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: "NOT_FOUND",
                message: "Team not found",
            },
        });
    });

    it("DELETE /api/team/:teamId returns 200 with deletion confirmation", async () => {
        mockTeamService.deleteTeam.mockResolvedValueOnce({
            message: "Team deleted successfully",
        });

        const res = await request(app).delete(`/api/team/${TEAM_ID}`);

        expect(mockTeamService.deleteTeam).toHaveBeenCalledWith(USER_ID, TEAM_ID);
        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: { message: "Team deleted successfully" },
        });
    });

    it("DELETE /api/team/:teamId propagates 403 AppError through errorHandler", async () => {
        mockTeamService.deleteTeam.mockRejectedValueOnce(
            new AppError("Unauthorized: Only the team owner can delete this team", 403),
        );

        const res = await request(app).delete(`/api/team/${TEAM_ID}`);

        expect(res.status).toBe(403);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: "FORBIDDEN",
                message: "Unauthorized: Only the team owner can delete this team",
            },
        });
    });
});
