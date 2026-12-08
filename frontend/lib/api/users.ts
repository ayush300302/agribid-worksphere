import { apiClient } from "./client";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role_id: number;
  role: string;
  is_active: boolean;
}

export interface UserCreate {
  full_name: string;
  email: string;
  password: string;
  role: "Admin" | "Project Manager" | "Developer" | "Tester";
}

export interface UserStatusUpdate {
  is_active: boolean;
}

export interface UserRoleUpdate {
  role: "Admin" | "Project Manager" | "Developer" | "Tester";
}

export const usersApi = {
  // Get all users (Admin only)
  getUsers: async (): Promise<User[]> => {
    const response = await apiClient.get<User[]>("/users/");
    return response.data;
  },

  // Get active Project Managers (Admin and Project Manager)
  getProjectManagers: async (): Promise<User[]> => {
    const response = await apiClient.get<User[]>("/users/project-managers");
    return response.data;
  },

  // Create a new user (Admin only)
  createUser: async (data: UserCreate): Promise<User> => {
    const response = await apiClient.post<User>("/users/", data);
    return response.data;
  },

  // Activate or deactivate a user (Admin only)
  updateUserStatus: async (
    userId: number,
    data: UserStatusUpdate,
  ): Promise<User> => {
    const response = await apiClient.patch<User>(
      `/users/${userId}/status`,
      data,
    );
    return response.data;
  },

  // Change a user's role (Admin only)
  updateUserRole: async (
    userId: number,
    data: UserRoleUpdate,
  ): Promise<User> => {
    const response = await apiClient.patch<User>(`/users/${userId}/role`, data);
    return response.data;
  },
};
