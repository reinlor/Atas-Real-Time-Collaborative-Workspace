import { describe, expect, it } from "@jest/globals";
import { Task } from "../../../src/modules/task/task.model.js";
import { Team } from "../../../src/modules/team/team.model.js";

describe("Task & Team Model Schema & Indexes", () => {
    describe("Task schema options", () => {
        it("enforces timestamps, strict, strictQuery, and optimisticConcurrency", () => {
            expect(Task.schema.get("timestamps")).toBe(true);
            expect(Task.schema.get("strict")).toBe(true);
            expect(Task.schema.get("strictQuery")).toBe(true);
            expect(Task.schema.get("optimisticConcurrency")).toBe(true);
        });

        it("defaults content to empty string and status to Pending", () => {
            const doc = new Task({
                title: "Check defaults",
                createdBy: "65f123456789012345678901",
            });

            expect(doc.content).toBe("");
            expect(doc.status).toBe("Pending");
            expect(doc.team).toBeNull();
        });
    });

    describe("Task indexes", () => {
        it("declares ESR compound indexes for owner, team, and status queries", () => {
            const indexes = Task.schema.indexes();
            const byName = new Map(indexes.map(([fields, opts]) => [opts?.name, fields]));

            expect(byName.get("idx_task_owner_team_status_sort")).toEqual({
                createdBy: 1,
                team: 1,
                status: 1,
                updatedAt: -1,
                createdAt: -1,
            });
            expect(byName.get("idx_task_team_status_sort")).toEqual({
                team: 1,
                status: 1,
                updatedAt: -1,
                createdAt: -1,
            });
            expect(byName.get("idx_task_owner_sort")).toEqual({
                createdBy: 1,
                updatedAt: -1,
                createdAt: -1,
            });
        });
    });

    describe("Team indexes & options", () => {
        it("enforces timestamps, strict, strictQuery, and optimisticConcurrency and indexes owner and members.user with createdAt", () => {
            expect(Team.schema.get("timestamps")).toBe(true);
            expect(Team.schema.get("strict")).toBe(true);
            expect(Team.schema.get("strictQuery")).toBe(true);
            expect(Team.schema.get("optimisticConcurrency")).toBe(true);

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
});
