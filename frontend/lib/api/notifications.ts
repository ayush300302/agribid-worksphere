import { apiClient } from "./client";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export function getNotificationStreamUrl(): string {
  return `${API_BASE_URL.replace(/\/$/, "")}/notifications/stream`;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  actor_id: number | null;
  actor_name: string | null;
  notification_type: string;
  title: string;
  message: string;
  project_id: number | null;
  project_key: string | null;
  ticket_id: number | null;
  ticket_key: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  total: number;
  unread_count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface NotificationPreferences {
  notify_assignments: boolean;
  notify_status_changes: boolean;
  notify_comments_mentions: boolean;
  notify_deadlines: boolean;
  notify_project_updates: boolean;
  updated_at: string;
}

export interface NotificationPreferencesUpdate {
  notify_assignments?: boolean;
  notify_status_changes?: boolean;
  notify_comments_mentions?: boolean;
  notify_deadlines?: boolean;
  notify_project_updates?: boolean;
}

export interface DeadlineReminderRunResponse {
  due_soon_created: number;
  overdue_created: number;
}

export const notificationsApi = {
  getNotifications: async (
    params: { unread_only?: boolean; page?: number; page_size?: number } = {},
  ): Promise<NotificationListResponse> => {
    const response = await apiClient.get<NotificationListResponse>(
      "/notifications/",
      { params },
    );
    return response.data;
  },

  markAsRead: async (notificationId: number): Promise<NotificationItem> => {
    const response = await apiClient.patch<NotificationItem>(
      `/notifications/${notificationId}/read`,
    );
    return response.data;
  },

  markAllAsRead: async (): Promise<{ marked_read: number }> => {
    const response = await apiClient.patch<{ marked_read: number }>(
      "/notifications/read-all",
    );
    return response.data;
  },

  getPreferences: async (): Promise<NotificationPreferences> => {
    const response = await apiClient.get<NotificationPreferences>(
      "/notifications/preferences",
    );
    return response.data;
  },

  updatePreferences: async (
    data: NotificationPreferencesUpdate,
  ): Promise<NotificationPreferences> => {
    const response = await apiClient.patch<NotificationPreferences>(
      "/notifications/preferences",
      data,
    );
    return response.data;
  },

  runDeadlineReminders: async (): Promise<DeadlineReminderRunResponse> => {
    const response = await apiClient.post<DeadlineReminderRunResponse>(
      "/notifications/reminders/run",
    );
    return response.data;
  },
};
