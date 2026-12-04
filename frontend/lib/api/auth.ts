
import { apiClient } from "./client";

// Login request payload
export interface LoginCredentials {
  email: string;
  password: string;
}

// Login API response
export interface LoginResponse {
  message: string;
}

// Current authenticated user response
export interface UserResponse {
  id: number;
  full_name: string;
  email: string;
  role_id: number;
  role: string;
  is_active: boolean;
}

// Authentication API functions
export const authApi = {
  /**
   * Login user.
   * POST /api/v1/auth/login
   */
  login: async (
    credentials: LoginCredentials
  ): Promise<LoginResponse> => {
    const response = await apiClient.post<LoginResponse>(
      "/auth/login",
      credentials
    );

    return response.data;
  },

  /**
   * Get current authenticated user.
   * GET /api/v1/auth/me
   */
  getCurrentUser: async (): Promise<UserResponse> => {
    const response = await apiClient.get<UserResponse>("/auth/me");

    return response.data;
  },

  /**
   * Logout user and delete authentication cookie.
   * POST /api/v1/auth/logout
   */
  logout: async (): Promise<{ message: string }> => {
    const response = await apiClient.post<{ message: string }>(
      "/auth/logout"
    );

    return response.data;
  },
};
