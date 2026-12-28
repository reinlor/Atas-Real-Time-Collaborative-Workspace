import { describe, expect, it } from "@jest/globals";
import { Dashboard } from "../../../src/modules/dashboard/dashboard.model.js";

describe("Dashboard model", () => {
    it("uses one unique userId index and defaults stats and snapshots", () => {
        const indexes = Dashboard.schema.indexes();
        expect(indexes).toContainEqual([
            { userId: 1 },
            expect.objectContaining({ unique: true, name: "idx_dashboard_user_unique" }),
        ]);

        const dashboard = new Dashboard({ userId: "65f123456789012345678901" });
        expect(dashboard.stats).toMatchObject({ totalTask: 0, inProgress: 0, completed: 0, shared: 0 });
        expect(dashboard.recentTask).toEqual([]);
    });
});
