import { describe, expect, it } from "@jest/globals";
import mongoose from "mongoose";
import { notificationSchema, notificationListQuerySchema } from "../../../src/modules/notification/notification.schema.js";

const USER_ID = "65f123456789012345678901";

describe("Notification schemas", () => {
    it("validates notification data and defaults read to false", () => {
        const parsed = notificationSchema.parse({ type: "invite", text: "New invite", userId: USER_ID });
        expect(parsed.userId).toBeInstanceOf(mongoose.Types.ObjectId);
        expect(parsed.read).toBe(false);
    });

    it("rejects malformed IDs and text outside source validation limits", () => {
        expect(notificationSchema.safeParse({ type: "x", text: "ok", userId: "bad" }).success).toBe(false);
        expect(notificationSchema.safeParse({ type: "invite", text: "x".repeat(251), userId: USER_ID }).success).toBe(false);
    });

    it("defaults and bounds pagination", () => {
        expect(notificationListQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
        expect(notificationListQuerySchema.safeParse({ page: "0" }).success).toBe(false);
        expect(notificationListQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
        expect(notificationListQuerySchema.safeParse({ unknown: "x" }).success).toBe(false);
    });
});
