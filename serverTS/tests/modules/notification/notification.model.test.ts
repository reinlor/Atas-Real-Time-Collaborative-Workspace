import { describe, expect, it } from "@jest/globals";
import { Notification } from "../../../src/modules/notification/notification.model.js";

describe("Notification model", () => {
    it("declares required notification fields and bounded text", () => {
        const notification = new Notification({});
        const error = notification.validateSync();
        expect(error?.errors.type).toBeDefined();
        expect(error?.errors.text).toBeDefined();
        expect(error?.errors.userId).toBeDefined();
        expect(Notification.schema.path("text").options.maxlength).toBe(250);
    });

    it("uses the user and sort/read compound indexes", () => {
        const indexes = Notification.schema.indexes().map(([keys, options]) => ({ keys, name: options.name }));
        expect(indexes).toContainEqual({ keys: { userId: 1, createdAt: -1 }, name: "idx_notification_user_created_at" });
        expect(indexes).toContainEqual({ keys: { userId: 1, read: 1 }, name: "idx_notification_user_read" });
    });
});
