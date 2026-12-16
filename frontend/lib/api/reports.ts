import { apiClient } from "./client";

export interface ReportFilterParams {
  project_id?: number;
  start_date?: string;
  end_date?: string;
}

export interface ReportSummaryMetrics {
  total_tickets: number;
  completed_tickets: number;
  open_tickets: number;
  overdue_tickets: number;
  completion_rate: number;
}

export interface CountBucket {
  label: string;
  count: number;
}

export interface SprintVelocityPoint {
  sprint_id: number;
  sprint_name: string;
  project_key: string;
  status: string;
  total_tickets: number;
  completed_tickets: number;
  total_effort: number;
  completed_effort: number;
}

export interface AssigneeWorkloadItem {
  user_id: number;
  full_name: string;
  role_name: string;
  open_tickets: number;
  in_progress_tickets: number;
  completed_tickets: number;
  overdue_tickets: number;
}

export interface ProjectProgressItem {
  project_id: number;
  project_key: string;
  project_name: string;
  total_tickets: number;
  completed_tickets: number;
  overdue_tickets: number;
  completion_rate: number;
}

export interface ReportsOverviewResponse {
  project_id: number | null;
  start_date: string | null;
  end_date: string | null;
  summary: ReportSummaryMetrics;
  by_status: CountBucket[];
  by_priority: CountBucket[];
  by_type: CountBucket[];
  sprint_velocity: SprintVelocityPoint[];
  assignee_workload: AssigneeWorkloadItem[];
  project_progress: ProjectProgressItem[];
}

export const reportsApi = {
  getOverview: async (
    params: ReportFilterParams = {},
  ): Promise<ReportsOverviewResponse> => {
    const response = await apiClient.get<ReportsOverviewResponse>(
      "/reports/overview",
      { params },
    );
    return response.data;
  },

  downloadCsv: async (params: ReportFilterParams = {}): Promise<void> => {
    const response = await apiClient.get<Blob>("/reports/export", {
      params,
      responseType: "blob",
    });

    const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "worksphere-report.csv");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
