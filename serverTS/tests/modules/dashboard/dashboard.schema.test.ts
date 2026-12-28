import { describe, expect, it } from "@jest/globals";
import mongoose from "mongoose";
import { dashboardSchema } from "../../../src/modules/dashboard/dashboard.schema.js";

describe("dashboard schema", () => {
    it("accepts dashboard stats, recent snapshots, and an ObjectId user", () => {
        const parsed = dashboardSchema.parse({
            userId: new mongoose.Types.ObjectId(),
            stats: { totalTask: 2, inProgress: 1, completed: 1, shared: 0 },
            recentTask: [{ title: "A task", status: "Pending", timestamp: "2026-01-01" }],
        });
        expect(parsed.stats.totalTask).toBe(2);
        expect(parsed.recentTask).toHaveLength(1);
        expect(parsed.userId).toBeInstanceOf(mongoose.Types.ObjectId);
    });

    it("rejects invalid user IDs and oversized embedded snapshots", () => {
        expect(dashboardSchema.safeParse({ userId: "bad" }).success).toBe(false);
        expect(dashboardSchema.safeParse({
            userId: new mongoose.Types.ObjectId(),
            recentTask: Array.from({ length: 11 }, () => ({ title: "A", status: "Pending" })),
        }).success).toBe(false);
    });
});
