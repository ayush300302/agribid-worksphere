
import { apiClient } from "./client";

// Team response
export interface Team {
  id: number;
  name: string;
  description: string | null;
  team_lead_id: number | null;
  created_at: string;
}

// Team member response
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

// Create team request
export interface TeamCreate {
  name: string;
  description?: string | null;
}

// Update team request
export interface TeamUpdate {
  name?: string | null;
  description?: string | null;
  is_archived?: boolean | null;
}

// Add team member request
export interface TeamMemberCreate {
  user_id: number;
}

// Assign team lead request
export interface TeamLeadUpdate {
  user_id: number;
}

// Remove team member response
export interface TeamMemberRemovalResponse {
  id: number;
  team_id: number;
  user_id: number;
  joined_at: string;
  left_at: string;
}

// Archive team response
export interface TeamArchiveResponse {
  message: string;
  team_id: number;
  team_name: string;
  is_archived: boolean;
}

export const teamsApi = {
  // Get all teams
  getTeams: async (): Promise<Team[]> => {
    const response = await apiClient.get<Team[]>("/teams/");
    return response.data;
  },

  // Get members of a team
  getTeamMembers: async (teamId: number): Promise<TeamMember[]> => {
    const response = await apiClient.get<TeamMember[]>(
      `/teams/${teamId}/members`,
    );
    return response.data;
  },

  // Create a team
  createTeam: async (data: TeamCreate): Promise<Team> => {
    const response = await apiClient.post<Team>("/teams/", data);
    return response.data;
  },

  // Update a team
  updateTeam: async (
    teamId: number,
    data: TeamUpdate,
  ): Promise<Team> => {
    const response = await apiClient.patch<Team>(
      `/teams/${teamId}`,
      data,
    );
    return response.data;
  },

  // Add a team member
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

  // Remove a team member
  removeTeamMember: async (
    teamId: number,
    userId: number,
  ): Promise<TeamMemberRemovalResponse> => {
    const response =
      await apiClient.delete<TeamMemberRemovalResponse>(
        `/teams/${teamId}/members/${userId}`,
      );
    return response.data;
  },

  // Assign team lead
  assignTeamLead: async (
    teamId: number,
    data: TeamLeadUpdate,
  ): Promise<Team> => {
    const response = await apiClient.patch<Team>(
      `/teams/${teamId}/lead`,
      data,
    );
    return response.data;
  },

  // Archive a team
  archiveTeam: async (
    teamId: number,
  ): Promise<TeamArchiveResponse> => {
    const response = await apiClient.patch<TeamArchiveResponse>(
      `/teams/${teamId}/archive`,
    );
    return response.data;
  },
};
