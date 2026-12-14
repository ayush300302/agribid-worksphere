import { apiClient } from "./client";

export interface ProjectAttachment {
  id: number;
  project_id: number;
  uploaded_by_id: number;
  uploaded_by_name: string | null;
  uploaded_by_email: string | null;
  filename: string;
  content_type: string | null;
  file_size: number;
  created_at: string;
}

export const projectAttachmentsApi = {
  getAttachments: async (projectId: number): Promise<ProjectAttachment[]> => {
    const response = await apiClient.get<ProjectAttachment[]>(
      `/projects/${projectId}/attachments/`,
    );
    return response.data;
  },

  uploadAttachment: async (
    projectId: number,
    file: File,
  ): Promise<ProjectAttachment> => {
    const formData = new FormData();
    formData.append("file", file);

    const response = await apiClient.post<ProjectAttachment>(
      `/projects/${projectId}/attachments/`,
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
        ? `/project-attachments/${attachmentId}/preview`
        : `/project-attachments/${attachmentId}/download`;

    const response = await apiClient.get<Blob>(endpoint, {
      responseType: "blob",
    });
    return response.data;
  },

  deleteAttachment: async (attachmentId: number): Promise<void> => {
    await apiClient.delete(`/project-attachments/${attachmentId}`);
  },
};
