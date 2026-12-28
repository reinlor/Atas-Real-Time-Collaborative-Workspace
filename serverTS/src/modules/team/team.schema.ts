import { z } from "zod";
import mongoose from "mongoose";

export const TEAM_ROLES = ["Editor", "Viewer"] as const;

export const teamObjectIdSchema = z
    .string()
    .refine((val) => mongoose.Types.ObjectId.isValid(val), {
        message: "Invalid Mongoose ObjectId",
    });

export const teamMemberSchema = z.object({
    user: teamObjectIdSchema.transform((val) => new mongoose.Types.ObjectId(val)),
    role: z.enum(TEAM_ROLES, { error: "Invalid team role" }).default("Editor"),
});

const uniqueMembersSchema = z
    .array(teamMemberSchema)
    .superRefine((members, ctx) => {
        const seen = new Set<string>();
        members.forEach((member, index) => {
            const id = member.user.toString();
            if (seen.has(id)) {
                ctx.addIssue({
                    code: "custom",
                    message: "Duplicate member user ID is not allowed",
                    path: [index, "user"],
                });
                return;
            }
            seen.add(id);
        });
    });

export const teamSchema = z.object({
    name: z
        .string({ error: "Team name is required" })
        .trim()
        .min(1, "Team name is required")
        .max(80, "Team name must be at most 80 characters"),
    owner: teamObjectIdSchema.transform((val) => new mongoose.Types.ObjectId(val)),
    members: uniqueMembersSchema.default([]),
});

export const createTeamSchema = z
    .object({
        name: z
            .string({ error: "Team name is required" })
            .trim()
            .min(1, "Team name is required")
            .max(80, "Team name must be at most 80 characters"),
        members: uniqueMembersSchema.optional().default([]),
    })
    .strict();

export const updateTeamSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(1, "Team name cannot be empty")
            .max(80, "Team name must be at most 80 characters")
            .optional(),
        members: uniqueMembersSchema.optional(),
    })
    .strict()
    .refine((data) => data.name !== undefined || data.members !== undefined, {
        message: "At least one field (name or members) must be provided",
    });

export type TeamRole = (typeof TEAM_ROLES)[number];
export type TeamMember = z.infer<typeof teamMemberSchema>;
export type ITeam = z.infer<typeof teamSchema>;
export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;
