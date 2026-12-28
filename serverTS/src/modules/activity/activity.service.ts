import mongoose from "mongoose";
import { Activity } from "./activity.model.js";
import { getJson, setJson } from "@/shared/services/index.js";
import type { GetActivitiesQuery } from "./activity.schema.js";
import type { ActivityDTO, ActivityListDTO } from "./activity.types.js";

const CACHE_TTL_SECONDS = 60;

export async function getActivities(
    userId: string,
    { page, limit }: GetActivitiesQuery,
): Promise<ActivityListDTO> {
    const cacheKey = `activity:${userId}`;
    const shouldCache = page === 1 && limit === 100;
    if (shouldCache) {
        const cached = await getJson<ActivityListDTO>(cacheKey);
        if (cached) return cached;
    }

    const filter = { userId: new mongoose.Types.ObjectId(userId) };
    const [activities, count] = await Promise.all([
        Activity.find(filter)
            .select("userId actorId type text createdAt")
            .populate({ path: "actorId", select: "username" })
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Activity.countDocuments(filter),
    ]);

    const result: ActivityListDTO = {
        activities: activities as unknown as ActivityDTO[],
        pagination: { page, limit, count, hasMore: page * limit < count },
    };
    if (shouldCache) await setJson(cacheKey, result, CACHE_TTL_SECONDS);
    return result;
}
