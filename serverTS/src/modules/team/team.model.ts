import mongoose, { Schema, model } from "mongoose";
import { TEAM_ROLES, type ITeam, type TeamMember } from "./team.schema.js";

const teamMemberSubSchema = new Schema<TeamMember>(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Account",
            required: true,
        },
        role: {
            type: String,
            enum: TEAM_ROLES,
            required: true,
            default: "Editor",
        },
    },
    { _id: false },
);

const teamSchema = new Schema<ITeam>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 80,
        },
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Account",
            required: true,
        },
        members: {
            type: [teamMemberSubSchema],
            default: [],
        },
    },
    {
        timestamps: true,
        strict: true,
        strictQuery: true,
        optimisticConcurrency: true,
    },
);

// ESR (Equality, Sort) compound indexes supporting:
// 1. User teams lookup by owner + newest-first sort (getUserTeams & task visibility)
teamSchema.index(
    { owner: 1, createdAt: -1 },
    { name: "idx_team_owner_created_at" },
);

// 2. User teams lookup by membership + newest-first sort (getUserTeams & task visibility)
teamSchema.index(
    { "members.user": 1, createdAt: -1 },
    { name: "idx_team_members_user_created_at" },
);

export const Team = model<ITeam>("Team", teamSchema);
