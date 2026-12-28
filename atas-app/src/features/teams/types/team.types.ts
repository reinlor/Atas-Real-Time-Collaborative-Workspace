export type TeamRole = "Editor" | "Viewer";
export interface TeamUser {
  _id: string;
  username: string;
  email: string;
}
export interface TeamMember {
  user: TeamUser;
  role: TeamRole;
}
export interface Team {
  _id: string;
  name: string;
  owner: TeamUser;
  members: TeamMember[];
  createdAt?: string;
  updatedAt?: string;
}
export interface TeamList {
  count: number;
  teams: Team[];
}
export interface TeamInput {
  name?: string;
  members?: Array<{ user: string; role: TeamRole }>;
}
export interface AccountSearchResult {
  users: TeamUser[];
}
