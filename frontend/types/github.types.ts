export interface GitHubFilterParams {
  project_id?: number;
  event_type?: string;
  search?: string;
}

export type { GitHubActivityItem } from "@/lib/api/github";
