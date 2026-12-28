import { apiRequest } from '@/lib/apiClient';
import type { Team, TeamList } from '@/features/teams/types/team.types';
export type TaskTeam = Team;
export type TaskTeamsResponse = TeamList;
export const taskTeamsApi = { list: () => apiRequest<TaskTeamsResponse>('/api/team/get') };
