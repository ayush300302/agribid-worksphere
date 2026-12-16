import { apiClient } from "./client";

export interface SearchTicketItem {
  id: number;
  ticket_key: string;
  title: string;
  ticket_type: string;
  status: string;
  priority: string;
  project_id: number;
  project_key: string;
}

export interface SearchProjectItem {
  id: number;
  key: string;
  name: string;
  status: string;
}

export interface SearchTeamItem {
  id: number;
  name: string;
  description: string | null;
}

export interface SearchUserItem {
  id: number;
  full_name: string;
  email: string;
  role: string | null;
}

export interface GlobalSearchResponse {
  query: string;
  tickets: SearchTicketItem[];
  projects: SearchProjectItem[];
  teams: SearchTeamItem[];
  users: SearchUserItem[];
}

export const searchApi = {
  search: async (query: string, limit = 6): Promise<GlobalSearchResponse> => {
    const response = await apiClient.get<GlobalSearchResponse>("/search/", {
      params: { q: query, limit },
    });
    return response.data;
  },
};
