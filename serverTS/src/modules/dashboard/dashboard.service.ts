import mongoose from "mongoose";
import { Dashboard } from "./dashboard.model.js";
import { Task } from "@/modules/task/task.model.js";
import { Team } from "@/modules/team/team.model.js";
import { Activity } from "@/modules/activity/activity.model.js";
import { getJson, setJson } from "@/shared/services/index.js";
import type {
    DashboardActivityDTO,
    DashboardResponseDTO,
    DashboardTaskDTO,
} from "./dashboard.types.js";

const DASHBOARD_CACHE_TTL_SECONDS = 60;
const EMPTY_STATS = { totalTask: 0, inProgress: 0, completed: 0, shared: 0 };

export async function getDashboardById(userId: string): Promise<DashboardResponseDTO> {
    const cacheKey = `dashboard:${userId}`;
    const cached = await getJson<DashboardResponseDTO>(cacheKey);
    if (cached) return cached;

    const objectUserId = new mongoose.Types.ObjectId(userId);
    const [dashboardResult, cachedActivities, teams] = await Promise.all([
        Dashboard.findOne({ userId: objectUserId }).select("-__v").lean(),
        getJson<DashboardActivityDTO[]>(`activity:${userId}`),
        Team.find({ $or: [{ owner: objectUserId }, { "members.user": objectUserId }] })
            .select("_id")
            .lean(),
    ]);
    const dashboard = dashboardResult as {
        stats?: DashboardResponseDTO["dashboardData"]["stats"];
        recentTask?: DashboardResponseDTO["dashboardData"]["recentTask"];
        userId?: mongoose.Types.ObjectId;
        createdAt?: Date;
        updatedAt?: Date;
    } | null;

    const recentActivity = cachedActivities
        ? cachedActivities.slice(0, 5)
        : (await Activity.find({ userId: objectUserId })
            .select("userId actorId type text createdAt")
            .populate({ path: "actorId", select: "username" })
            .sort({ createdAt: -1 })
            .limit(5)
            .lean()) as unknown as DashboardActivityDTO[];

    const teamIds = teams.map((team) => team._id);
    const taskData = (await Task.find({
        $or: [{ createdBy: objectUserId }, { team: { $in: teamIds } }],
    })
        .select("title content status createdBy team createdAt updatedAt")
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(5)
        .lean()) as unknown as DashboardTaskDTO[];

    const response: DashboardResponseDTO = {
        dashboardData: {
            stats: dashboard?.stats ?? EMPTY_STATS,
            recentTask: dashboard?.recentTask ?? [],
            ...(dashboard?.userId ? { userId: dashboard.userId } : {}),
            ...(dashboard?.createdAt ? { createdAt: dashboard.createdAt } : {}),
            ...(dashboard?.updatedAt ? { updatedAt: dashboard.updatedAt } : {}),
            recentActivity,
        },
        taskData,
    };

    await setJson(cacheKey, response, DASHBOARD_CACHE_TTL_SECONDS);
    return response;
}
