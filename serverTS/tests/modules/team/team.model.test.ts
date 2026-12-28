import { describe, expect, it } from "@jest/globals";
import { Team } from "../../../src/modules/team/team.model.js";

const OWNER_ID = "65f123456789012345678901";
const MEMBER_ID = "65f123456789012345678902";

describe("Team Model Schema & Indexes (team.model.ts)", () => {
    it("enforces timestamps, strict, strictQuery, and optimisticConcurrency", () => {
        expect(Team.schema.get("timestamps")).toBe(true);
        expect(Team.schema.get("strict")).toBe(true);
        expect(Team.schema.get("strictQuery")).toBe(true);
        expect(Team.schema.get("optimisticConcurrency")).toBe(true);
    });

    it("applies defaults and disables _id on member subdocuments", () => {
        const doc = new Team({
            name: "  Backend Team  ",
            owner: OWNER_ID,
            members: [{ user: MEMBER_ID }],
        });

        expect(doc.name).toBe("Backend Team");
        expect(doc.members).toHaveLength(1);
        expect(doc.members[0]?.role).toBe("Editor");
        expect((doc.members[0] as unknown as { _id?: unknown })._id).toBeUndefined();
    });

    it("requires name and owner", async () => {
        const doc = new Team({});

        await expect(doc.validate()).rejects.toMatchObject({
            errors: {
                name: expect.anything(),
                owner: expect.anything(),
            },
        });
    });

    it("rejects invalid member role values", async () => {
        const doc = new Team({
            name: "Security",
            owner: OWNER_ID,
            members: [{ user: MEMBER_ID, role: "Admin" as "Editor" }],
        });

        await expect(doc.validate()).rejects.toMatchObject({
            errors: {
                "members.0.role": expect.anything(),
            },
        });
    });

    it("declares ESR compound indexes for owner and members.user sorted by createdAt", () => {
        const indexes = Team.schema.indexes();
        const byName = new Map(indexes.map(([fields, opts]) => [opts?.name, fields]));

        expect(byName.get("idx_team_owner_created_at")).toEqual({
            owner: 1,
            createdAt: -1,
        });
        expect(byName.get("idx_team_members_user_created_at")).toEqual({
            "members.user": 1,
            createdAt: -1,
        });
    });
});
