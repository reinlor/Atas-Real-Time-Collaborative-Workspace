import type { Types } from "mongoose";

export interface ActivityActorDTO {
    _id: Types.ObjectId | string;
    username: string;
}

export interface ActivityDTO {
    _id: Types.ObjectId | string;
    userId: Types.ObjectId | string;
    actorId: ActivityActorDTO | Types.ObjectId | string;
    type: string;
    text: string;
    createdAt: Date;
}

export interface ActivityListDTO {
    activities: ActivityDTO[];
    pagination: { page: number; limit: number; count: number; hasMore: boolean };
}
