import { apiClient } from "./client";

export interface TeamMemberSummary {
  user_id: number;
  full_name: string;
  email: string;
  role: string;
  is_team_lead: boolean;
}

export interface Team {
  id: number;
  name: string;
  description: string | null;
  team_lead_id: number | null;
  team_lead_name?: string | null;
  project_manager_id: number | null;
  project_manager_name?: string | null;
  is_archived?: boolean;
  is_member?: boolean;
  project_count?: number;
  members_preview?: TeamMemberSummary[];
  created_at: string;
}

export interface TeamMember {
  id: number;
  team_id: number;
  team_name: string;
  user_id: number;
  user_name: string;
  email: string;
  role: string;
  is_team_lead: boolean;
  joined_at: string;
  left_at: string | null;
}

export interface TeamPermission {
  id: number;
  team_id: number;
  user_id: number;
  permission: "view" | "manage";
  created_at: string;
}

export interface MyTeamPermission {
  team_id: number;
  permission: "view" | "manage";
  can_manage: boolean;
}

export interface EligibleTeamMember {
  id: number;
  full_name: string;
  email: string;
  role_id: number;
  role: string;
  is_active: boolean;
}

export interface TeamPermissionCreate {
  user_id: number;
  permission: "view" | "manage";
}

export interface TeamPermissionUpdate {
  permission: "view" | "manage";
}

export interface TeamCreate {
  name: string;
  description?: string | null;
  project_manager_id: number;
}

export interface TeamUpdate {
  name?: string | null;
  description?: string | null;
  project_manager_id?: number | null;
  is_archived?: boolean | null;
}

export interface TeamMemberCreate {
  user_id: number;
}

export interface TeamLeadUpdate {
  user_id: number;
}

export interface TeamMemberRemovalResponse {
  id: number;
  team_id: number;
  user_id: number;
  joined_at: string;
  left_at: string;
}

export interface TeamArchiveResponse {
  message: string;
  team_id: number;
  team_name: string;
  is_archived: boolean;
}

export const teamsApi = {
  getTeams: async (): Promise<Team[]> => {
    const response = await apiClient.get<Team[]>("/teams/");
    return response.data;
  },

  getTeamMembers: async (teamId: number): Promise<TeamMember[]> => {
    const response = await apiClient.get<TeamMember[]>(
      `/teams/${teamId}/members`,
    );
    return response.data;
  },

  getMyTeamPermission: async (teamId: number): Promise<MyTeamPermission> => {
    const response = await apiClient.get<MyTeamPermission>(
      `/teams/${teamId}/my-permission`,
    );
    return response.data;
  },

  getEligibleTeamMembers: async (
    teamId: number,
  ): Promise<EligibleTeamMember[]> => {
    const response = await apiClient.get<EligibleTeamMember[]>(
      `/teams/${teamId}/eligible-members`,
    );
    return response.data;
  },

  createTeam: async (data: TeamCreate): Promise<Team> => {
    const response = await apiClient.post<Team>("/teams/", data);
    return response.data;
  },

  updateTeam: async (teamId: number, data: TeamUpdate): Promise<Team> => {
    const response = await apiClient.patch<Team>(`/teams/${teamId}`, data);
    return response.data;
  },

  addTeamMember: async (
    teamId: number,
    data: TeamMemberCreate,
  ): Promise<TeamMember> => {
    const response = await apiClient.post<TeamMember>(
      `/teams/${teamId}/members`,
      data,
    );
    return response.data;
  },

  removeTeamMember: async (
    teamId: number,
    userId: number,
  ): Promise<TeamMemberRemovalResponse> => {
    const response = await apiClient.delete<TeamMemberRemovalResponse>(
      `/teams/${teamId}/members/${userId}`,
    );
    return response.data;
  },

  assignTeamLead: async (
    teamId: number,
    data: TeamLeadUpdate,
  ): Promise<Team> => {
    const response = await apiClient.patch<Team>(`/teams/${teamId}/lead`, data);
    return response.data;
  },

  archiveTeam: async (teamId: number): Promise<TeamArchiveResponse> => {
    const response = await apiClient.patch<TeamArchiveResponse>(
      `/teams/${teamId}/archive`,
    );
    return response.data;
  },

  grantTeamPermission: async (
    teamId: number,
    data: TeamPermissionCreate,
  ): Promise<TeamPermission> => {
    const response = await apiClient.post<TeamPermission>(
      `/teams/${teamId}/permissions`,
      data,
    );
    return response.data;
  },

  getTeamPermissions: async (teamId: number): Promise<TeamPermission[]> => {
    const response = await apiClient.get<TeamPermission[]>(
      `/teams/${teamId}/permissions`,
    );
    return response.data;
  },

  updateTeamPermission: async (
    teamId: number,
    userId: number,
    data: TeamPermissionUpdate,
  ): Promise<TeamPermission> => {
    const response = await apiClient.patch<TeamPermission>(
      `/teams/${teamId}/permissions/${userId}`,
      data,
    );
    return response.data;
  },

  revokeTeamPermission: async (
    teamId: number,
    userId: number,
  ): Promise<void> => {
    await apiClient.delete(`/teams/${teamId}/permissions/${userId}`);
  },
};
