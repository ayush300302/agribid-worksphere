import { apiClient } from "./client";

export interface GoogleCalendarStatus {
  connected: boolean;
  google_email: string | null;
}

export interface GoogleCalendarEvent {
  id: string;
  title: string;
  start: string | null;
  end: string | null;
  html_link: string | null;
}

export interface GoogleSyncResponse {
  synced_events: number;
}

export const googleCalendarApi = {
  getStatus: async (): Promise<GoogleCalendarStatus> => {
    const response = await apiClient.get<GoogleCalendarStatus>(
      "/integrations/google/status",
    );
    return response.data;
  },

  getConnectUrl: async (): Promise<{ auth_url: string }> => {
    const response = await apiClient.get<{ auth_url: string }>(
      "/integrations/google/connect",
    );
    return response.data;
  },

  disconnect: async (): Promise<{ connected: boolean }> => {
    const response = await apiClient.delete<{ connected: boolean }>(
      "/integrations/google/disconnect",
    );
    return response.data;
  },

  getEvents: async (): Promise<GoogleCalendarEvent[]> => {
    const response = await apiClient.get<GoogleCalendarEvent[]>(
      "/integrations/google/events",
    );
    return response.data;
  },

  syncDeadlines: async (): Promise<GoogleSyncResponse> => {
    const response = await apiClient.post<GoogleSyncResponse>(
      "/integrations/google/sync",
    );
    return response.data;
  },
};
