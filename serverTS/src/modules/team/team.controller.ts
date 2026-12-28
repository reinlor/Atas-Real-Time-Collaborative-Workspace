import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import * as teamService from "./team.service.js";
import { createTeamSchema, updateTeamSchema } from "./team.schema.js";
import {
    createSuccessResponse,
    createErrorResponse,
} from "@/shared/utils/apiResponse.js";
import type {
    PopulatedTeamDTO,
    CreateTeamResponseDTO,
    UpdateTeamResponseDTO,
    UserTeamsResponseDTO,
    DeleteTeamResponseDTO,
} from "./team.types.js";

function extractSingleParam(param: string | string[] | undefined): string {
    return typeof param === "string" ? param : "";
}

// Controller to create a team
export const createTeam = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }

        const parsed = createTeamSchema.safeParse(req.body);
        if (!parsed.success) {
            const message = parsed.error.issues[0]?.message ?? "Invalid team payload";
            return res.status(400).json(createErrorResponse(400, message));
        }

        const created = await teamService.createTeam(userId, parsed.data);
        return res
            .status(201)
            .json(createSuccessResponse<CreateTeamResponseDTO>(created));
    } catch (error) {
        next(error);
    }
};

// Controller to update a team
export const updateTeam = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        const teamId = extractSingleParam(req.params.teamId);
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }
        if (!mongoose.Types.ObjectId.isValid(teamId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid team ID format"));
        }

        const parsed = updateTeamSchema.safeParse(req.body);
        if (!parsed.success) {
            const message = parsed.error.issues[0]?.message ?? "Invalid team update payload";
            return res.status(400).json(createErrorResponse(400, message));
        }

        const updated = await teamService.updateTeam(userId, teamId, parsed.data);
        return res
            .status(200)
            .json(createSuccessResponse<UpdateTeamResponseDTO>(updated));
    } catch (error) {
        next(error);
    }
};

// Controller to retrieve a single team by ID
export const findTeamById = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        const teamId = extractSingleParam(req.params.teamId);
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }
        if (!mongoose.Types.ObjectId.isValid(teamId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid team ID format"));
        }

        const team = await teamService.findTeamById(userId, teamId);
        return res
            .status(200)
            .json(createSuccessResponse<PopulatedTeamDTO>(team));
    } catch (error) {
        next(error);
    }
};

// Controller to retrieve all teams where the user is owner or member
export const getUserTeams = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }

        const result = await teamService.getUserTeams(userId);
        return res
            .status(200)
            .json(createSuccessResponse<UserTeamsResponseDTO>(result));
    } catch (error) {
        next(error);
    }
};

// Controller to delete a team
export const deleteTeam = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res
                .status(401)
                .json(createErrorResponse(401, "Authentication required"));
        }

        const teamId = extractSingleParam(req.params.teamId);
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid user ID format"));
        }
        if (!mongoose.Types.ObjectId.isValid(teamId)) {
            return res
                .status(400)
                .json(createErrorResponse(400, "Invalid team ID format"));
        }

        const result = await teamService.deleteTeam(userId, teamId);
        return res
            .status(200)
            .json(createSuccessResponse<DeleteTeamResponseDTO>(result));
    } catch (error) {
        next(error);
    }
};
