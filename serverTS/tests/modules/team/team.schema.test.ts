import { describe, expect, it } from "@jest/globals";
import mongoose from "mongoose";
import {
    teamSchema,
    createTeamSchema,
    updateTeamSchema,
    teamMemberSchema,
} from "../../../src/modules/team/team.schema.js";

const VALID_OWNER_ID = "65f123456789012345678901";
const MEMBER_ONE_ID = "65f123456789012345678902";
const MEMBER_TWO_ID = "65f123456789012345678903";

describe("Team Zod Schemas (team.schema.ts)", () => {
    describe("teamMemberSchema", () => {
        it("transforms valid user ObjectId and defaults role to Editor", () => {
            const result = teamMemberSchema.safeParse({ user: MEMBER_ONE_ID });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.user).toBeInstanceOf(mongoose.Types.ObjectId);
                expect(result.data.user.toString()).toBe(MEMBER_ONE_ID);
                expect(result.data.role).toBe("Editor");
            }
        });

        it("accepts Viewer role", () => {
            const result = teamMemberSchema.safeParse({
                user: MEMBER_ONE_ID,
                role: "Viewer",
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.role).toBe("Viewer");
            }
        });

        it("rejects invalid role and invalid user ObjectId", () => {
            expect(
                teamMemberSchema.safeParse({ user: MEMBER_ONE_ID, role: "Admin" }).success,
            ).toBe(false);
            expect(
                teamMemberSchema.safeParse({ user: "invalid-id", role: "Editor" }).success,
            ).toBe(false);
        });
    });

    describe("teamSchema", () => {
        it("accepts valid team data and defaults members to empty array", () => {
            const result = teamSchema.safeParse({
                name: "  Core Engineering  ",
                owner: VALID_OWNER_ID,
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.name).toBe("Core Engineering");
                expect(result.data.owner).toBeInstanceOf(mongoose.Types.ObjectId);
                expect(result.data.owner.toString()).toBe(VALID_OWNER_ID);
                expect(result.data.members).toEqual([]);
            }
        });

        it("rejects missing or invalid owner ObjectId", () => {
            expect(teamSchema.safeParse({ name: "Core", owner: null }).success).toBe(false);
            expect(teamSchema.safeParse({ name: "Core", owner: "bad-id" }).success).toBe(false);
        });

        it("rejects duplicate members", () => {
            const result = teamSchema.safeParse({
                name: "Core",
                owner: VALID_OWNER_ID,
                members: [
                    { user: MEMBER_ONE_ID, role: "Editor" },
                    { user: MEMBER_ONE_ID, role: "Viewer" },
                ],
            });

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.issues[0]?.message).toBe(
                    "Duplicate member user ID is not allowed",
                );
            }
        });
    });

    describe("createTeamSchema", () => {
        it("accepts trimmed name with optional members defaulting to []", () => {
            const result = createTeamSchema.safeParse({ name: "  Product Design  " });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toEqual({
                    name: "Product Design",
                    members: [],
                });
            }
        });

        it("accepts valid members list", () => {
            const result = createTeamSchema.safeParse({
                name: "QA",
                members: [
                    { user: MEMBER_ONE_ID, role: "Editor" },
                    { user: MEMBER_TWO_ID, role: "Viewer" },
                ],
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.members).toHaveLength(2);
                expect(result.data.members[0]?.user.toString()).toBe(MEMBER_ONE_ID);
                expect(result.data.members[1]?.role).toBe("Viewer");
            }
        });

        it("rejects empty, whitespace-only, or overlong names", () => {
            expect(createTeamSchema.safeParse({ name: "" }).success).toBe(false);
            expect(createTeamSchema.safeParse({ name: "   " }).success).toBe(false);
            expect(createTeamSchema.safeParse({ name: "a".repeat(81) }).success).toBe(false);
        });

        it("rejects unknown fields such as owner (strict mode)", () => {
            const result = createTeamSchema.safeParse({
                name: "Alpha",
                owner: VALID_OWNER_ID,
            });

            expect(result.success).toBe(false);
        });

        it("rejects duplicate members in creation payload", () => {
            const result = createTeamSchema.safeParse({
                name: "Alpha",
                members: [
                    { user: MEMBER_ONE_ID, role: "Editor" },
                    { user: MEMBER_ONE_ID, role: "Editor" },
                ],
            });

            expect(result.success).toBe(false);
        });
    });

    describe("updateTeamSchema", () => {
        it("accepts name-only update", () => {
            const result = updateTeamSchema.safeParse({ name: "  Renamed Team  " });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toEqual({ name: "Renamed Team" });
            }
        });

        it("accepts members-only update including clearing members", () => {
            const result = updateTeamSchema.safeParse({ members: [] });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data).toEqual({ members: [] });
            }
        });

        it("rejects empty update payload", () => {
            const result = updateTeamSchema.safeParse({});

            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.issues[0]?.message).toBe(
                    "At least one field (name or members) must be provided",
                );
            }
        });

        it("rejects unknown fields like owner (strict mode)", () => {
            const result = updateTeamSchema.safeParse({
                name: "Renamed",
                owner: MEMBER_ONE_ID,
            });

            expect(result.success).toBe(false);
        });

        it("rejects empty name or duplicate members", () => {
            expect(updateTeamSchema.safeParse({ name: "   " }).success).toBe(false);
            expect(
                updateTeamSchema.safeParse({
                    members: [
                        { user: MEMBER_ONE_ID, role: "Editor" },
                        { user: MEMBER_ONE_ID, role: "Viewer" },
                    ],
                }).success,
            ).toBe(false);
        });
    });
});
