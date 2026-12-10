import { apiClient } from "./client";

export interface Project {
  id: number;
  name: string;
  key: string;
  description: string | null;
  icon: string | null;
  project_manager_id: number;
  project_manager_name?: string | null;
  team_id: number;
  team_name?: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  visibility: string | null;
  created_at: string;
}

export interface ProjectCreate {
  name: string;
  key: string;
  description?: string | null;
  icon?: string | null;
  project_manager_id: number;
  team_id: number;
  start_date?: string | null;
  end_date?: string | null;
  status?: string;
  visibility?: string | null;
}

export interface ProjectUpdate {
  name?: string | null;
  key?: string | null;
  description?: string | null;
  icon?: string | null;
  project_manager_id?: number | null;
  team_id?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  status?: string | null;
  visibility?: string | null;
}

export interface ProjectMemberCreate {
  user_id: number;
}

export interface ProjectMember {
  id: number;
  project_id: number;
  user_id: number;
  user_name: string | null;
  email: string | null;
  role: string | null;
  joined_at: string;
  left_at: string | null;
}

export interface ProjectMemberRemovalResponse {
  id: number;
  project_id: number;
  user_id: number;
  joined_at: string;
  left_at: string;
}

export const projectsApi = {
  // Get all projects accessible to the current user
  getProjects: async (): Promise<Project[]> => {
    const response = await apiClient.get<Project[]>("/projects/");
    return response.data;
  },

  // Get project details
  getProjectById: async (projectId: number): Promise<Project> => {
    const response = await apiClient.get<Project>(`/projects/${projectId}`);
    return response.data;
  },

  // Create a project
  createProject: async (data: ProjectCreate): Promise<Project> => {
    const response = await apiClient.post<Project>("/projects/", data);
    return response.data;
  },

  // Update a project
  updateProject: async (
    projectId: number,
    data: ProjectUpdate,
  ): Promise<Project> => {
    const response = await apiClient.patch<Project>(
      `/projects/${projectId}`,
      data,
    );
    return response.data;
  },

  // Archive a project
  archiveProject: async (projectId: number): Promise<Project> => {
    const response = await apiClient.patch<Project>(
      `/projects/${projectId}/archive`,
    );
    return response.data;
  },

  // Restore an archived project
  restoreProject: async (projectId: number): Promise<Project> => {
    const response = await apiClient.patch<Project>(
      `/projects/${projectId}/restore`,
    );
    return response.data;
  },

  // Add a project member
  addProjectMember: async (
    projectId: number,
    data: ProjectMemberCreate,
  ): Promise<ProjectMember> => {
    const response = await apiClient.post<ProjectMember>(
      `/projects/${projectId}/members`,
      data,
    );
    return response.data;
  },

  // Get members of a project accessible to the current user
  getProjectMembers: async (projectId: number): Promise<ProjectMember[]> => {
    const response = await apiClient.get<ProjectMember[]>(
      `/projects/${projectId}/members`,
    );
    return response.data;
  },

  // Remove a project member
  removeProjectMember: async (
    projectId: number,
    userId: number,
  ): Promise<ProjectMemberRemovalResponse> => {
    const response = await apiClient.delete<ProjectMemberRemovalResponse>(
      `/projects/${projectId}/members/${userId}`,
    );
    return response.data;
  },
};
