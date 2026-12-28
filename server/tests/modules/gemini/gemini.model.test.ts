import { jest, describe, expect, it } from "@jest/globals";

const mockGenerateContent = jest.fn<(...args: unknown[]) => Promise<{ text?: string }>>();
jest.unstable_mockModule("../../../src/config/gemini.js", () => ({
    ai: { models: { generateContent: mockGenerateContent } },
}));
jest.unstable_mockModule("../../../src/config/env.js", () => ({
    env: { GEMINI_MODEL: "gemini-test" },
}));

const { generateTextFromGemini } = await import("../../../src/modules/gemini/gemini.model.js");

describe("Gemini model adapter", () => {
    it("uses the configured model and project management Markdown instructions", async () => {
        mockGenerateContent.mockResolvedValueOnce({ text: "# Output" });
        await expect(generateTextFromGemini("draft a plan")).resolves.toBe("# Output");
        expect(mockGenerateContent).toHaveBeenCalledWith(expect.objectContaining({
            model: "gemini-test",
            contents: "draft a plan",
            config: expect.objectContaining({ temperature: 0.2 }),
        }));
    });
});
