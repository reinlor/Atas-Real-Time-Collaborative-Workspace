import type { HydratedDocument, Model, Types } from "mongoose";
import type { ITeam, TeamRole } from "./team.schema.js";

export interface ITeamTimestamps {
    createdAt: Date;
    updatedAt: Date;
}

export type TeamDocument = HydratedDocument<ITeam & ITeamTimestamps>;
export type TeamModel = Model<ITeam & ITeamTimestamps>;

export interface PopulatedTeamUser {
    _id: Types.ObjectId | string;
    username: string;
    email: string;
}

export interface PopulatedTeamMember {
    user: PopulatedTeamUser | Types.ObjectId | string;
    role: TeamRole;
}

export interface PopulatedTeamDTO {
    _id: Types.ObjectId | string;
    name: string;
    owner: PopulatedTeamUser | Types.ObjectId | string;
    members: PopulatedTeamMember[];
    createdAt?: Date;
    updatedAt?: Date;
}

export interface CreateTeamResponseDTO {
    message: string;
    team: PopulatedTeamDTO;
}

export interface UpdateTeamResponseDTO {
    message: string;
    team: PopulatedTeamDTO;
}

export interface UserTeamsResponseDTO {
    count: number;
    teams: PopulatedTeamDTO[];
}

export interface DeleteTeamResponseDTO {
    message: string;
}
