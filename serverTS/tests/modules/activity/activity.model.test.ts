import { describe, expect, it } from "@jest/globals";
import { Activity } from "../../../src/modules/activity/activity.model.js";

describe("Activity Model", () => {
    it("requires recipient, actor, type, and text", async () => {
        await expect(new Activity({}).validate()).rejects.toMatchObject({
            errors: { userId: expect.anything(), actorId: expect.anything(), type: expect.anything(), text: expect.anything() },
        });
    });

    it("uses createdAt without an unnecessary updatedAt timestamp", () => {
        expect(Activity.schema.path("createdAt")).toBeDefined();
        expect(Activity.schema.path("updatedAt")).toBeUndefined();
        const indexes = Activity.schema.indexes();
        expect(indexes).toContainEqual([
            { userId: 1, createdAt: -1 },
            expect.objectContaining({ name: "idx_activity_user_created_at" }),
        ]);
    });
});
