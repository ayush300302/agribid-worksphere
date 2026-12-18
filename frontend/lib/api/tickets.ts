import { apiClient } from "./client";

export type TicketType =
  | "Epic"
  | "Story"
  | "Task"
  | "Subtask"
  | "Bug"
  | "Improvement"
  | "Technical Debt";

export type TicketStatus =
  | "Backlog"
  | "To Do"
  | "In Progress"
  | "In Review"
  | "Testing"
  | "Done"
  | "Blocked"
  | "Reopened"
  | "Cancelled";

export type TicketPriority = "Low" | "Medium" | "High" | "Critical";

export type TicketSortBy =
  | "created_at"
  | "updated_at"
  | "due_date"
  | "priority";
export type SortOrder = "asc" | "desc";

export interface TicketLabel {
  id: number;
  name: string;
  color: string | null;
}

export interface Ticket {
  id: number;
  project_id: number;
  ticket_key: string;
  title: string;
  description: string | null;
  ticket_type: TicketType;
  status: TicketStatus;
  priority: TicketPriority;
  reporter_id: number;
  reporter_name: string | null;
  assignee_id: number | NoneToNull;
  assignee_name: string | null;
  tester_id: number | null;
  tester_name: string | null;
  parent_ticket_id: number | null;
  sprint_id?: number | null;
  sprint_name?: string | null;
  start_date: string | null;
  due_date: string | null;
  estimated_effort: number | null;
  labels: TicketLabel[];
  comments_count?: number;
  attachments_count?: number;
  completed_at: string | null;
  completed_by_id: number | null;
  completed_by_name: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  deleted_by_id: number | null;
  created_at: string;
  updated_at: string;
}

type NoneToNull = null;

export interface TicketListResponse {
  items: Ticket[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface TicketListParams {
  project_id?: number;
  search?: string;
  status?: TicketStatus[];
  priority?: TicketPriority[];
  ticket_type?: TicketType[];
  assignee_id?: number;
  unassigned?: boolean;
  reporter_id?: number;
  tester_id?: number;
  team_id?: number;
  sprint_id?: number;
  backlog_only?: boolean;
  labels?: string[];
  due_date_from?: string;
  due_date_to?: string;
  created_from?: string;
  created_to?: string;
  overdue?: boolean;
  include_deleted?: boolean;
  sort_by?: TicketSortBy;
  sort_order?: SortOrder;
  page?: number;
  page_size?: number;
}

export interface TicketCreate {
  project_id: number;
  title: string;
  description?: string | null;
  ticket_type?: TicketType;
  status?: TicketStatus;
  priority?: TicketPriority;
  assignee_id?: number | null;
  tester_id?: number | null;
  parent_ticket_id?: number | null;
  sprint_id?: number | null;
  start_date?: string | null;
  due_date?: string | null;
  estimated_effort?: number | null;
  labels?: string[];
}

export interface TicketUpdate {
  title?: string;
  description?: string | null;
  ticket_type?: TicketType;
  status?: TicketStatus;
  priority?: TicketPriority;
  assignee_id?: number | null;
  tester_id?: number | null;
  parent_ticket_id?: number | null;
  sprint_id?: number | null;
  start_date?: string | null;
  due_date?: string | null;
  estimated_effort?: number | null;
  labels?: string[];
}

export interface TicketDeleteResponse {
  message: string;
  ticket_id: number;
  ticket_key: string;
  deleted_at: string;
}

export interface TicketStatusHistoryItem {
  id: number;
  ticket_id: number;
  old_status: TicketStatus;
  new_status: TicketStatus;
  changed_by_id: number;
  changed_by_name: string;
  changed_by_email: string;
  changed_at: string;
}

export interface TicketStatusHistoryResponse {
  items: TicketStatusHistoryItem[];
  total: number;
}

export interface TicketAssignmentHistoryItem {
  id: number;
  ticket_id: number;
  old_assignee_id: number | null;
  old_assignee_name: string | null;
  new_assignee_id: number | null;
  new_assignee_name: string | null;
  old_tester_id: number | null;
  old_tester_name: string | null;
  new_tester_id: number | null;
  new_tester_name: string | null;
  changed_by_id: number;
  changed_by_name: string;
  changed_by_email: string;
  changed_at: string;
}

export interface TicketAssignmentHistoryResponse {
  items: TicketAssignmentHistoryItem[];
  total: number;
}

export interface TicketActivityItem {
  id: number;
  ticket_id: number;
  user_id: number | null;
  user_name: string | null;
  user_email: string | null;
  activity_type: string;
  description: string;
  activity_metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface TicketActivityListResponse {
  items: TicketActivityItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

function buildTicketQueryParams(
  params: TicketListParams = {},
): URLSearchParams {
  const searchParams = new URLSearchParams();

  if (params.project_id !== undefined) {
    searchParams.set("project_id", String(params.project_id));
  }
  if (params.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }
  params.status?.forEach((value) => searchParams.append("status", value));
  params.priority?.forEach((value) => searchParams.append("priority", value));
  params.ticket_type?.forEach((value) =>
    searchParams.append("ticket_type", value),
  );
  if (params.assignee_id !== undefined) {
    searchParams.set("assignee_id", String(params.assignee_id));
  }
  if (params.unassigned !== undefined) {
    searchParams.set("unassigned", String(params.unassigned));
  }
  if (params.reporter_id !== undefined) {
    searchParams.set("reporter_id", String(params.reporter_id));
  }
  if (params.tester_id !== undefined) {
    searchParams.set("tester_id", String(params.tester_id));
  }
  if (params.team_id !== undefined) {
    searchParams.set("team_id", String(params.team_id));
  }
  if (params.sprint_id !== undefined) {
    searchParams.set("sprint_id", String(params.sprint_id));
  }
  if (params.backlog_only !== undefined) {
    searchParams.set("backlog_only", String(params.backlog_only));
  }
  params.labels?.forEach((value) => searchParams.append("labels", value));
  if (params.due_date_from) {
    searchParams.set("due_date_from", params.due_date_from);
  }
  if (params.due_date_to) {
    searchParams.set("due_date_to", params.due_date_to);
  }
  if (params.created_from) {
    searchParams.set("created_from", params.created_from);
  }
  if (params.created_to) {
    searchParams.set("created_to", params.created_to);
  }
  if (params.overdue !== undefined) {
    searchParams.set("overdue", String(params.overdue));
  }
  if (params.include_deleted !== undefined) {
    searchParams.set("include_deleted", String(params.include_deleted));
  }
  if (params.sort_by) {
    searchParams.set("sort_by", params.sort_by);
  }
  if (params.sort_order) {
    searchParams.set("sort_order", params.sort_order);
  }
  if (params.page !== undefined) {
    searchParams.set("page", String(params.page));
  }
  if (params.page_size !== undefined) {
    searchParams.set("page_size", String(params.page_size));
  }

  return searchParams;
}

export const ticketsApi = {
  getLabels: async (): Promise<TicketLabel[]> => {
    const response = await apiClient.get<TicketLabel[]>("/tickets/labels/");
    return response.data;
  },

  getTickets: async (
    params: TicketListParams = {},
  ): Promise<TicketListResponse> => {
    const query = buildTicketQueryParams(params);
    const queryString = query.toString();
    const url = queryString ? `/tickets/?${queryString}` : "/tickets/";
    const response = await apiClient.get<TicketListResponse>(url);
    return response.data;
  },

  getTicketById: async (ticketId: number): Promise<Ticket> => {
    const response = await apiClient.get<Ticket>(`/tickets/${ticketId}`);
    return response.data;
  },

  createTicket: async (data: TicketCreate): Promise<Ticket> => {
    const response = await apiClient.post<Ticket>("/tickets/", data);
    return response.data;
  },

  updateTicket: async (
    ticketId: number,
    data: TicketUpdate,
  ): Promise<Ticket> => {
    const response = await apiClient.patch<Ticket>(
      `/tickets/${ticketId}`,
      data,
    );
    return response.data;
  },

  deleteTicket: async (ticketId: number): Promise<TicketDeleteResponse> => {
    const response = await apiClient.delete<TicketDeleteResponse>(
      `/tickets/${ticketId}`,
    );
    return response.data;
  },

  restoreTicket: async (ticketId: number): Promise<Ticket> => {
    const response = await apiClient.patch<Ticket>(
      `/tickets/${ticketId}/restore`,
    );
    return response.data;
  },

  getStatusHistory: async (
    ticketId: number,
  ): Promise<TicketStatusHistoryResponse> => {
    const response = await apiClient.get<TicketStatusHistoryResponse>(
      `/tickets/${ticketId}/history/`,
    );
    return response.data;
  },

  getAssignmentHistory: async (
    ticketId: number,
  ): Promise<TicketAssignmentHistoryResponse> => {
    const response = await apiClient.get<TicketAssignmentHistoryResponse>(
      `/tickets/${ticketId}/assignment-history/`,
    );
    return response.data;
  },

  getActivities: async (
    ticketId: number,
    page = 1,
    pageSize = 20,
  ): Promise<TicketActivityListResponse> => {
    const response = await apiClient.get<TicketActivityListResponse>(
      `/tickets/${ticketId}/activities/`,
      {
        params: { page, page_size: pageSize },
      },
    );
    return response.data;
  },
};
