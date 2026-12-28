import { describe, expect, it } from "@jest/globals";
import { generatePromptSchema } from "../../../src/modules/gemini/gemini.schema.js";

describe("Gemini prompt schema", () => {
    it("trims and accepts a non-empty prompt", () => {
        expect(generatePromptSchema.parse({ prompt: "  Make a plan  " })).toEqual({
            prompt: "Make a plan",
        });
    });

    it.each([
        {},
        { prompt: "  " },
        { prompt: 42 },
        { prompt: null },
        { prompt: "valid", extra: true },
    ])("rejects an invalid payload: %o", (payload) => {
        expect(generatePromptSchema.safeParse(payload).success).toBe(false);
    });
});
