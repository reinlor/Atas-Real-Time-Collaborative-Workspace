import { jest, beforeEach, describe, expect, it } from "@jest/globals";

const mockGenerate = jest.fn<(...args: unknown[]) => Promise<string | undefined>>();
const mockLogger = {
    child: jest.fn(() => mockLogger),
    error: jest.fn(),
};

jest.unstable_mockModule("../../../src/modules/gemini/gemini.model.js", () => ({
    generateTextFromGemini: mockGenerate,
}));
jest.unstable_mockModule("../../../src/shared/utils/index.js", () => ({
    logger: mockLogger,
    sanitizedError: (error: unknown) => error instanceof Error ? error.message : String(error),
}));

const { generatePrompt } = await import("../../../src/modules/gemini/gemini.service.js");

describe("Gemini service", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("returns generated Markdown", async () => {
        mockGenerate.mockResolvedValueOnce("# Plan");
        await expect(generatePrompt("plan it")).resolves.toEqual({ markdown: "# Plan" });
        expect(mockGenerate).toHaveBeenCalledWith("plan it");
    });

    it("normalizes model failures to an operational API error", async () => {
        mockGenerate.mockRejectedValueOnce(new Error("provider details"));
        await expect(generatePrompt("plan it")).rejects.toMatchObject({
            statusCode: 500,
            message: "Failed to generate content from Gemini API",
        });
    });

    it("rejects empty model output", async () => {
        mockGenerate.mockResolvedValueOnce(undefined);
        await expect(generatePrompt("plan it")).rejects.toMatchObject({ statusCode: 500 });
    });
});
