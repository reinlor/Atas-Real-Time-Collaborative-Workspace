import mongoose, { type PopulateOptions, type Types } from "mongoose";
import { Team } from "./team.model.js";
import { AppError } from "@/middleware/errorHandler.js";
import { logger, sanitizedError } from "@/shared/utils/index.js";
import {
    createAndEmitNotification,
    getJson,
    setJson,
    invalidateUserCaches,
    invalidateTeamCaches,
} from "@/shared/services/index.js";
import type { CreateTeamInput, UpdateTeamInput, TeamRole } from "./team.schema.js";
import type {
    PopulatedTeamDTO,
    CreateTeamResponseDTO,
    UpdateTeamResponseDTO,
    UserTeamsResponseDTO,
    DeleteTeamResponseDTO,
} from "./team.types.js";

const teamLogger = logger.child({ module: "TeamService" });

const TEAM_CACHE_TTL_SECONDS = 60;

const TEAM_POPULATE_OPTIONS: PopulateOptions[] = [
    { path: "owner", select: "username email" },
    { path: "members.user", select: "username email" },
];

const truncate = (str: string | null | undefined, maxLength = 20): string => {
    if (!str) return "";
    return str.length > maxLength ? `${str.substring(0, maxLength)}...` : str;
};

function extractEntityId(ref: Types.ObjectId | string | { _id: Types.ObjectId | string }): string {
    if (typeof ref === "string") return ref;
    if (ref instanceof mongoose.Types.ObjectId) return ref.toString();
    return ref._id.toString();
}

function hasTeamAccess(team: PopulatedTeamDTO, userId: string): boolean {
    if (extractEntityId(team.owner) === userId) {
        return true;
    }
    return team.members.some((member) => extractEntityId(member.user) === userId);
}

function stripVersion(doc: unknown): PopulatedTeamDTO {
    const raw =
        typeof doc === "object" &&
        doc !== null &&
        "toObject" in doc &&
        typeof (doc as { toObject?: unknown }).toObject === "function"
            ? (doc as { toObject: () => Record<string, unknown> }).toObject()
            : ({ ...(doc as Record<string, unknown>) } as Record<string, unknown>);

    delete raw.__v;
    return raw as unknown as PopulatedTeamDTO;
}

async function notifyUsersSafely(
    notifications: Array<{ userId: string; type: string; text: string }>,
): Promise<void> {
    if (notifications.length === 0) return;

    const results = await Promise.allSettled(
        notifications.map((payload) => createAndEmitNotification(payload)),
    );

    results.forEach((result, index) => {
        if (result.status === "rejected") {
            const payload = notifications[index];
            teamLogger.error(
                { err: sanitizedError(result.reason), userId: payload?.userId, type: payload?.type },
                "Failed to notify team member",
            );
        }
    });
}

async function invalidateAffectedUsers(userIds: Iterable<string>, teamId?: string): Promise<void> {
    const uniqueIds = [...new Set(userIds)];
    const tasks: Array<Promise<unknown>> = uniqueIds.map((id) => invalidateUserCaches(id));
    if (teamId) {
        tasks.push(invalidateTeamCaches(teamId));
    }
    await Promise.all(tasks);
}

export async function createTeam(
    userId: string,
    input: CreateTeamInput,
): Promise<CreateTeamResponseDTO> {
    const filteredMembers = input.members.filter(
        (member) => member.user.toString() !== userId,
    );

    const savedTeam = await Team.create({
        name: input.name,
        owner: userId,
        members: filteredMembers,
    });

    await savedTeam.populate(TEAM_POPULATE_OPTIONS);
    const populatedTeam = stripVersion(savedTeam);

    const teamName = truncate(savedTeam.name, 20);
    const memberIds = filteredMembers.map((member) => member.user.toString());

    const notifications = memberIds.map((memberId) => ({
        userId: memberId,
        type: "invite",
        text: `You were added to "${teamName}"`,
    }));

    await Promise.all([
        notifyUsersSafely(notifications),
        invalidateAffectedUsers([userId, ...memberIds]),
    ]);

    return {
        message: "Team created successfully",
        team: populatedTeam,
    };
}

export async function findTeamById(
    userId: string,
    teamId: string,
): Promise<PopulatedTeamDTO> {
    const cacheKey = `team:${teamId}`;
    const cachedTeam = await getJson<PopulatedTeamDTO>(cacheKey);
    if (cachedTeam) {
        if (!hasTeamAccess(cachedTeam, userId)) {
            throw new AppError("You do not have access to this team", 403);
        }
        return cachedTeam;
    }

    const team = (await Team.findById(teamId)
        .select("-__v")
        .populate(TEAM_POPULATE_OPTIONS)
        .lean()) as PopulatedTeamDTO | null;

    if (!team) {
        throw new AppError("Team not found", 404);
    }

    if (!hasTeamAccess(team, userId)) {
        throw new AppError("You do not have access to this team", 403);
    }

    await setJson(cacheKey, team, TEAM_CACHE_TTL_SECONDS);

    return team;
}

export async function getUserTeams(userId: string): Promise<UserTeamsResponseDTO> {
    const cacheKey = `teams:${userId}`;
    const cached = await getJson<UserTeamsResponseDTO>(cacheKey);
    if (cached) {
        return cached;
    }

    const teams = (await Team.find({
        $or: [{ owner: userId }, { "members.user": userId }],
    })
        .select("-__v")
        .populate(TEAM_POPULATE_OPTIONS)
        .sort({ createdAt: -1 })
        .lean()) as PopulatedTeamDTO[];

    const responseBody: UserTeamsResponseDTO = {
        count: teams.length,
        teams,
    };

    await setJson(cacheKey, responseBody, TEAM_CACHE_TTL_SECONDS);

    return responseBody;
}

export async function updateTeam(
    userId: string,
    teamId: string,
    updates: UpdateTeamInput,
): Promise<UpdateTeamResponseDTO> {
    const team = await Team.findById(teamId);
    if (!team) {
        throw new AppError("Team not found", 404);
    }

    if (team.owner.toString() !== userId) {
        throw new AppError("Unauthorized: Only the team owner can update this team", 403);
    }

    const existingMemberMap = new Map<string, TeamRole>(
        team.members.map((member) => [member.user.toString(), member.role]),
    );
    const previousMemberIds = [...existingMemberMap.keys()];

    if (updates.name !== undefined) {
        team.name = updates.name;
    }

    let nextMemberIds = previousMemberIds;
    const notifications: Array<{ userId: string; type: string; text: string }> = [];

    if (updates.members !== undefined) {
        const filteredMembers = updates.members.filter(
            (member) => member.user.toString() !== userId,
        );
        team.members = filteredMembers;
        nextMemberIds = filteredMembers.map((member) => member.user.toString());
    }

    const updatedTeam = await team.save();
    await updatedTeam.populate(TEAM_POPULATE_OPTIONS);
    const populatedTeam = stripVersion(updatedTeam);

    if (updates.members !== undefined) {
        const teamName = truncate(updatedTeam.name, 20);
        for (const member of team.members) {
            const memberId = member.user.toString();
            const previousRole = existingMemberMap.get(memberId);

            if (!previousRole) {
                notifications.push({
                    userId: memberId,
                    type: "invite",
                    text: `You were added to "${teamName}"`,
                });
            } else if (previousRole !== member.role) {
                notifications.push({
                    userId: memberId,
                    type: "role",
                    text: `Your role on "${teamName}" was changed to ${member.role}`,
                });
            }
        }
    }

    await Promise.all([
        notifyUsersSafely(notifications),
        invalidateAffectedUsers([userId, ...previousMemberIds, ...nextMemberIds], teamId),
    ]);

    return {
        message: "Team updated successfully",
        team: populatedTeam,
    };
}

export async function deleteTeam(
    userId: string,
    teamId: string,
): Promise<DeleteTeamResponseDTO> {
    const deletedTeam = (await Team.findOneAndDelete({
        _id: teamId,
        owner: userId,
    })
        .select("members.user")
        .lean()) as { members?: Array<{ user: Types.ObjectId | string }> } | null;

    if (!deletedTeam) {
        const exists = await Team.exists({ _id: teamId });
        if (exists) {
            throw new AppError("Unauthorized: Only the team owner can delete this team", 403);
        }
        throw new AppError("Team not found", 404);
    }

    const memberIds = (deletedTeam.members ?? []).map((member) => member.user.toString());
    await invalidateAffectedUsers([userId, ...memberIds], teamId);

    return {
        message: "Team deleted successfully",
    };
}
