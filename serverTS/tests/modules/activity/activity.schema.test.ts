import { describe, expect, it } from "@jest/globals";
import mongoose from "mongoose";
import { activitySchema, getActivitiesQuerySchema } from "../../../src/modules/activity/activity.schema.js";

const USER_ID = "65f123456789012345678901";

describe("Activity Schema", () => {
    it("validates and transforms required activity fields", () => {
        const parsed = activitySchema.parse({ userId: USER_ID, actorId: USER_ID, type: "task", text: "Created task" });
        expect(parsed.userId).toBeInstanceOf(mongoose.Types.ObjectId);
        expect(parsed.actorId.toString()).toBe(USER_ID);
    });

    it("rejects invalid IDs and short text fields", () => {
        expect(activitySchema.safeParse({ userId: "bad", actorId: USER_ID, type: "x", text: "ok" }).success).toBe(false);
    });

    it("defaults to the legacy 100 item page and rejects invalid pagination", () => {
        expect(getActivitiesQuerySchema.parse({})).toEqual({ page: 1, limit: 100 });
        expect(getActivitiesQuerySchema.parse({ page: "2", limit: "25" })).toEqual({ page: 2, limit: 25 });
        expect(getActivitiesQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
        expect(getActivitiesQuerySchema.safeParse({ other: "value" }).success).toBe(false);
    });
});
