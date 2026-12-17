import { apiClient } from "./client";

export interface GitHubActivityItem {
  id: number;
  project_id: number | null;
  project_key: string | null;
  ticket_id: number | null;
  ticket_key: string | null;
  event_type: string;
  repository: string;
  branch: string | null;
  commit_sha: string | null;
  pr_number: number | null;
  title: string;
  author_name: string;
  html_url: string | null;
  status: string;
  created_at: string;
}

export interface GitHubActivitySummary {
  total_events: number;
  pushes: number;
  open_prs: number;
  merged_prs: number;
  linked_tickets: number;
}

export interface GitHubActivityListResponse {
  items: GitHubActivityItem[];
  summary: GitHubActivitySummary;
}

export interface GitHubSimulatePayload {
  event_type: "push" | "pull_request";
  repository?: string;
  branch?: string;
  title: string;
  pr_number?: number;
  status: "pushed" | "opened" | "merged" | "closed";
}

export const githubApi = {
  getActivity: async (
    params: {
      project_id?: number;
      ticket_id?: number;
      event_type?: string;
      search?: string;
    } = {},
  ): Promise<GitHubActivityListResponse> => {
    const response = await apiClient.get<GitHubActivityListResponse>(
      "/github/activity",
      { params },
    );
    return response.data;
  },

  simulateEvent: async (
    data: GitHubSimulatePayload,
  ): Promise<GitHubActivityItem> => {
    const response = await apiClient.post<GitHubActivityItem>(
      "/github/simulate",
      data,
    );
    return response.data;
  },
};
