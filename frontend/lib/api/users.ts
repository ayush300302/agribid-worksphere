import { apiClient } from "./client";

export type AccountStatus = "Active" | "Inactive" | "Pending";
export type UserRole = "Admin" | "Project Manager" | "Developer" | "Tester";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role_id: number;
  role: string;
  is_active: boolean;
  account_status?: AccountStatus | string;
  created_at?: string | null;
  updated_at?: string | null;
  last_login_at?: string | null;
}

export interface UserDetail extends User {
  teams: { id: number; name: string }[];
  projects: { id: number; name: string; key: string }[];
}

export interface UserCreate {
  full_name: string;
  email: string;
  password?: string;
  role: UserRole;
}

export interface UserUpdatePayload {
  full_name?: string;
  email?: string;
  role?: UserRole;
  account_status?: AccountStatus;
}

export interface UserStatusUpdate {
  is_active: boolean;
}

export interface UserRoleUpdate {
  role: UserRole;
}

export interface ExcelPreviewRow {
  row_number: number;
  user_id: number | null;
  full_name: string;
  email: string;
  role: string;
  account_status: string;
  action: "create" | "update" | "unchanged" | "error";
  changes: string[];
  errors: string[];
}

export interface ExcelPreviewResponse {
  total_rows: number;
  summary: {
    create: number;
    update: number;
    unchanged: number;
    error: number;
  };
  rows: ExcelPreviewRow[];
}

export interface ExcelConfirmResponse {
  created_count: number;
  updated_count: number;
  skipped_count: number;
  errors: { row_number: number; email: string; reason: string }[];
  dev_invite_links: { email: string; invite_url: string }[];
}

export interface ResendInviteResponse {
  message: string;
  sent_via_smtp: boolean;
  invite_url: string | null;
  expires_at: string;
}

export const usersApi = {
  getUsers: async (): Promise<User[]> => {
    const response = await apiClient.get<User[]>("/users/");
    return response.data;
  },

  getUserDetail: async (userId: number): Promise<UserDetail> => {
    const response = await apiClient.get<UserDetail>(`/users/${userId}`);
    return response.data;
  },

  getProjectManagers: async (): Promise<User[]> => {
    const response = await apiClient.get<User[]>("/users/project-managers");
    return response.data;
  },

  createUser: async (data: UserCreate): Promise<User> => {
    const response = await apiClient.post<User>("/users/", data);
    return response.data;
  },

  updateUser: async (
    userId: number,
    data: UserUpdatePayload,
  ): Promise<User> => {
    const response = await apiClient.patch<User>(`/users/${userId}`, data);
    return response.data;
  },

  resendInvite: async (userId: number): Promise<ResendInviteResponse> => {
    const response = await apiClient.post<ResendInviteResponse>(
      `/users/${userId}/resend-invite`,
    );
    return response.data;
  },

  previewImportExcel: async (file: File): Promise<ExcelPreviewResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<ExcelPreviewResponse>(
      "/users/import/preview",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  confirmImportExcel: async (
    rows: ExcelPreviewRow[],
    sendInvites = true,
  ): Promise<ExcelConfirmResponse> => {
    const response = await apiClient.post<ExcelConfirmResponse>(
      "/users/import/confirm",
      { rows, send_invites: sendInvites },
    );
    return response.data;
  },

  exportUsersExcel: async (): Promise<Blob> => {
    const response = await apiClient.get<Blob>("/users/export", {
      responseType: "blob",
    });
    return response.data;
  },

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

  updateUserRole: async (
    userId: number,
    data: UserRoleUpdate,
  ): Promise<User> => {
    const response = await apiClient.patch<User>(`/users/${userId}/role`, data);
    return response.data;
  },

  acceptInvite: async (token: string, newPassword: string): Promise<{ message: string }> => {
    const response = await apiClient.post<{ message: string }>(
      "/auth/accept-invite",
      { token, new_password: newPassword },
    );
    return response.data;
  },
};
