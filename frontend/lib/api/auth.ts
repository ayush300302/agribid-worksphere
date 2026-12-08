import { apiClient } from "./client";

// ==========================================
// Login Request
// ==========================================

export interface LoginCredentials {
  email: string;
  password: string;
}

// ==========================================
// Authentication Response
// ==========================================

export interface LoginResponse {
  message: string;
}

// ==========================================
// Current Authenticated User
// ==========================================

export interface UserResponse {
  id: number;
  full_name: string;
  email: string;
  role_id: number;
  role: string;
  is_active: boolean;
}

// ==========================================
// Authentication API
// ==========================================

export const authApi = {
  /**
   * Login user.
   * POST /api/v1/auth/login
   *
   * Backend sets access and refresh HttpOnly cookies.
   */
  login: async (credentials: LoginCredentials): Promise<LoginResponse> => {
    const response = await apiClient.post<LoginResponse>(
      "/auth/login",
      credentials,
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
   * Refresh access and refresh tokens.
   * POST /api/v1/auth/refresh
   *
   * Backend reads the refresh token from its HttpOnly cookie.
   * New cookies are set automatically.
   */
  refresh: async (): Promise<{ message: string }> => {
    const response = await apiClient.post<{ message: string }>("/auth/refresh");

    return response.data;
  },

  /**
   * Logout user.
   * POST /api/v1/auth/logout
   *
   * Backend revokes the refresh token and clears both cookies.
   */
  logout: async (): Promise<{ message: string }> => {
    const response = await apiClient.post<{ message: string }>("/auth/logout");

    return response.data;
  },
};
