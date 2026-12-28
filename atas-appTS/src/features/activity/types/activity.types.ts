export interface ActivityActor {
  _id: string;
  username: string;
}
export interface Activity {
  _id: string;
  userId: string;
  actorId: ActivityActor | string;
  type: string;
  text: string;
  createdAt: string;
}
export interface ActivityList {
  activities: Activity[];
  pagination: { page: number; limit: number; count: number; hasMore: boolean };
}
