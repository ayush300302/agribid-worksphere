import { apiClient } from "./client";

export interface TicketCommentMention {
  id: number;
  mentioned_user_id: number;
  mentioned_user_name: string;
}

export interface TicketComment {
  id: number;
  ticket_id: number;
  user_id: number;
  author_name: string | null;
  author_email: string | null;
  parent_comment_id: number | null;
  content: string;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
  mentions: TicketCommentMention[];
}

export interface TicketCommentCreate {
  content: string;
  parent_comment_id?: number | null;
  mention_user_ids?: number[];
}

export interface TicketCommentUpdate {
  content: string;
  mention_user_ids?: number[] | null;
}

export const ticketCommentsApi = {
  getComments: async (ticketId: number): Promise<TicketComment[]> => {
    const response = await apiClient.get<TicketComment[]>(
      `/tickets/${ticketId}/comments/`,
    );
    return response.data;
  },

  createComment: async (
    ticketId: number,
    data: TicketCommentCreate,
  ): Promise<TicketComment> => {
    const response = await apiClient.post<TicketComment>(
      `/tickets/${ticketId}/comments/`,
      data,
    );
    return response.data;
  },

  updateComment: async (
    commentId: number,
    data: TicketCommentUpdate,
  ): Promise<TicketComment> => {
    const response = await apiClient.patch<TicketComment>(
      `/ticket-comments/${commentId}`,
      data,
    );
    return response.data;
  },

  deleteComment: async (commentId: number): Promise<void> => {
    await apiClient.delete(`/ticket-comments/${commentId}`);
  },
};
