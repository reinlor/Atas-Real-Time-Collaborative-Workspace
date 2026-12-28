import { jest, describe, expect, it, beforeEach } from "@jest/globals";
import express from "express";
import request from "supertest";

const mockGeneratePrompt = jest.fn<(...args: unknown[]) => Promise<unknown>>();
let authenticated = true;

const mockAuth = (_req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!authenticated) {
        res.status(401).json({ success: false, error: { code: "UNAUTHORIZED", message: "Token not found" } });
        return;
    }
    next();
};
const passthrough = (_req: express.Request, _res: express.Response, next: express.NextFunction) => next();

jest.unstable_mockModule("../../../src/modules/gemini/gemini.service.js", () => ({
    generatePrompt: mockGeneratePrompt,
}));
jest.unstable_mockModule("../../../src/middleware/auth.js", () => ({ default: mockAuth }));
jest.unstable_mockModule("../../../src/middleware/rateLimit.js", () => ({
    apiRateLimiter: passthrough,
    authRateLimiter: passthrough,
    loginRateLimiter: passthrough,
    registerRateLimiter: passthrough,
}));
jest.unstable_mockModule("../../../src/routes/health.routes.js", () => ({ default: express.Router() }));

const { default: apiRouter } = await import("../../../src/routes/index.js");
const { AppError, errorHandler } = await import("../../../src/middleware/errorHandler.js");

const app = express();
app.use(express.json());
app.use("/api", apiRouter);
app.use(errorHandler);

describe("Gemini routes", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        authenticated = true;
    });

    it("POST /api/gemini/generate returns the standard success envelope", async () => {
        mockGeneratePrompt.mockResolvedValueOnce({ markdown: "# Plan" });
        const response = await request(app).post("/api/gemini/generate").send({ prompt: "  plan  " });
        expect(mockGeneratePrompt).toHaveBeenCalledWith("plan");
        expect(response.status).toBe(200);
        expect(response.body).toEqual({ success: true, data: { markdown: "# Plan" } });
    });

    it.each([{}, { prompt: " " }, { prompt: 12 }])("rejects invalid prompt payload %o", async (body) => {
        const response = await request(app).post("/api/gemini/generate").send(body);
        expect(response.status).toBe(400);
        expect(response.body).toEqual({ success: false, error: {
            code: "BAD_REQUEST",
            message: "A valid string prompt is required in the request body.",
        } });
    });

    it("returns the auth middleware error when unauthenticated", async () => {
        authenticated = false;
        const response = await request(app).post("/api/gemini/generate").send({ prompt: "plan" });
        expect(response.status).toBe(401);
        expect(response.body.success).toBe(false);
        expect(mockGeneratePrompt).not.toHaveBeenCalled();
    });

    it("returns a standard error envelope for model failures", async () => {
        mockGeneratePrompt.mockRejectedValueOnce(new AppError("Failed to generate content from Gemini API", 500));
        const response = await request(app).post("/api/gemini/generate").send({ prompt: "plan" });
        expect(response.status).toBe(500);
        expect(response.body).toEqual({ success: false, error: {
            code: "INTERNAL_ERROR",
            message: "Failed to generate content from Gemini API",
        } });
    });
});
