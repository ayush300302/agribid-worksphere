import { apiClient } from "./client";

export interface DashboardProjectSummary {
  id: number;
  key: string;
  name: string;
  status: string;
  total_tickets: number;
  completed_tickets: number;
  overdue_tickets: number;
  completion_percentage: number;
}

export interface DashboardTicketItem {
  id: number;
  ticket_key: string;
  title: string;
  ticket_type: string;
  status: string;
  priority: string;
  due_date: string | null;
  project_id: number;
  project_key: string;
  assignee_name: string | null;
  tester_name: string | null;
}

export interface DashboardActivityItem {
  id: number;
  ticket_id: number;
  ticket_key: string;
  user_name: string | null;
  activity_type: string;
  description: string;
  created_at: string;
}

export interface TeamDistributionItem {
  team_id: number;
  team_name: string;
  project_count: number;
  active_ticket_count: number;
}

export interface WorkloadItem {
  user_id: number;
  user_name: string;
  role: string;
  assigned_count: number;
  in_progress_count: number;
  completed_count: number;
}

export interface DashboardSummary {
  role: string;
  metrics: Record<string, number>;
  projects: DashboardProjectSummary[];
  work_queue: DashboardTicketItem[];
  upcoming_deadlines: DashboardTicketItem[];
  recent_activities: DashboardActivityItem[];
  team_distribution: TeamDistributionItem[];
  team_workload: WorkloadItem[];
}

export const dashboardApi = {
  getSummary: async (): Promise<DashboardSummary> => {
    const response = await apiClient.get<DashboardSummary>(
      "/dashboard/summary",
    );
    return response.data;
  },
};
