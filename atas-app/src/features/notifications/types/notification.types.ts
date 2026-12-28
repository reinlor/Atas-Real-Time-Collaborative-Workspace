export interface Notification {
  _id: string;
  type: string;
  text: string;
  userId: string;
  read: boolean;
  createdAt: string;
  updatedAt?: string;
}
export interface NotificationList {
  notifications: Notification[];
  pagination: { page: number; limit: number; count: number; hasMore: boolean };
}
