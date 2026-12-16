import { apiClient } from "./client";

export type SprintStatus = "Planning" | "Active" | "Completed";

export interface Sprint {
  id: number;
  project_id: number;
  project_key: string | null;
  project_name: string | null;
  name: string;
  goal: string | null;
  start_date: string | null;
  end_date: string | null;
  status: SprintStatus;
  created_by_id: number;
  created_by_name: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  total_tickets: number;
  completed_tickets: number;
  pending_tickets: number;
  progress_percentage: number;
}

export interface SprintCreate {
  project_id: number;
  name: string;
  goal?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface SprintUpdate {
  name?: string;
  goal?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface SprintCompletePayload {
  incomplete_action: "move_to_backlog" | "move_to_sprint";
  target_sprint_id?: number | null;
}

export const sprintsApi = {
  getSprints: async (
    params: { project_id?: number; status?: SprintStatus } = {},
  ): Promise<Sprint[]> => {
    const response = await apiClient.get<Sprint[]>("/sprints/", { params });
    return response.data;
  },

  getSprintById: async (sprintId: number): Promise<Sprint> => {
    const response = await apiClient.get<Sprint>(`/sprints/${sprintId}`);
    return response.data;
  },

  createSprint: async (data: SprintCreate): Promise<Sprint> => {
    const response = await apiClient.post<Sprint>("/sprints/", data);
    return response.data;
  },

  updateSprint: async (
    sprintId: number,
    data: SprintUpdate,
  ): Promise<Sprint> => {
    const response = await apiClient.patch<Sprint>(
      `/sprints/${sprintId}`,
      data,
    );
    return response.data;
  },

  startSprint: async (sprintId: number): Promise<Sprint> => {
    const response = await apiClient.post<Sprint>(
      `/sprints/${sprintId}/start`,
    );
    return response.data;
  },

  completeSprint: async (
    sprintId: number,
    data: SprintCompletePayload,
  ): Promise<Sprint> => {
    const response = await apiClient.post<Sprint>(
      `/sprints/${sprintId}/complete`,
      data,
    );
    return response.data;
  },

  addTickets: async (
    sprintId: number,
    ticketIds: number[],
  ): Promise<Sprint> => {
    const response = await apiClient.post<Sprint>(
      `/sprints/${sprintId}/tickets`,
      { ticket_ids: ticketIds },
    );
    return response.data;
  },

  removeTicket: async (sprintId: number, ticketId: number): Promise<Sprint> => {
    const response = await apiClient.delete<Sprint>(
      `/sprints/${sprintId}/tickets/${ticketId}`,
    );
    return response.data;
  },

  deleteSprint: async (sprintId: number): Promise<{ message: string }> => {
    const response = await apiClient.delete<{ message: string }>(
      `/sprints/${sprintId}`,
    );
    return response.data;
  },
};
