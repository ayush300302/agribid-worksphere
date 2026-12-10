import { apiClient } from "./client";

export interface TicketAttachment {
  id: number;
  ticket_id: number;
  uploaded_by_id: number;
  uploaded_by_name: string | null;
  uploaded_by_email: string | null;
  filename: string;
  content_type: string | null;
  file_size: number;
  created_at: string;
}

export const ticketAttachmentsApi = {
  getAttachments: async (ticketId: number): Promise<TicketAttachment[]> => {
    const response = await apiClient.get<TicketAttachment[]>(
      `/tickets/${ticketId}/attachments/`,
    );
    return response.data;
  },

  uploadAttachment: async (
    ticketId: number,
    file: File,
  ): Promise<TicketAttachment> => {
    const formData = new FormData();
    formData.append("file", file);

    const response = await apiClient.post<TicketAttachment>(
      `/tickets/${ticketId}/attachments/`,
      formData,
    );
    return response.data;
  },

  fetchAttachmentBlob: async (
    attachmentId: number,
    mode: "download" | "preview",
  ): Promise<Blob> => {
    const endpoint =
      mode === "preview"
        ? `/ticket-attachments/${attachmentId}/preview`
        : `/ticket-attachments/${attachmentId}/download`;

    const response = await apiClient.get<Blob>(endpoint, {
      responseType: "blob",
    });
    return response.data;
  },

  deleteAttachment: async (attachmentId: number): Promise<void> => {
    await apiClient.delete(`/ticket-attachments/${attachmentId}`);
  },
};
