import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  projectsApi,
  type ProjectCreate,
  type ProjectUpdate,
  type ProjectMemberCreate,
  type ProjectMemberPermissionUpdate,
} from "@/lib/api/projects";
import { projectAttachmentsApi } from "@/lib/api/project-attachments";
import {
  projectAttachmentsQueryKey,
  projectOverviewQueryKey,
} from "./use-projects";

export const PROJECTS_QUERY_KEY = ["projects"] as const;

export const projectDetailQueryKey = (projectId: number) =>
  ["project", projectId] as const;

export const projectMembersQueryKey = (projectId: number) =>
  ["project-members", projectId] as const;

// Create a project
export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ProjectCreate) => projectsApi.createProject(data),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: PROJECTS_QUERY_KEY,
      });
      toast.success("Project created successfully.");
    },
  });
}

// Update a project
export function useUpdateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      data,
    }: {
      projectId: number;
      data: ProjectUpdate;
    }) => projectsApi.updateProject(projectId, data),

    onSuccess: async (project) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: PROJECTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: projectDetailQueryKey(project.id),
        }),
      ]);
      toast.success("Project updated successfully.");
    },
  });
}

// Archive a project
export function useArchiveProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (projectId: number) => projectsApi.archiveProject(projectId),

    onSuccess: async (project) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: PROJECTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: projectDetailQueryKey(project.id),
        }),
      ]);
      toast.success("Project archived successfully.");
    },
  });
}

// Restore an archived project
export function useRestoreProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (projectId: number) => projectsApi.restoreProject(projectId),

    onSuccess: async (project) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: PROJECTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: projectDetailQueryKey(project.id),
        }),
      ]);
      toast.success("Project restored successfully.");
    },
  });
}

// Add a project member
export function useAddProjectMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      data,
    }: {
      projectId: number;
      data: ProjectMemberCreate;
    }) => projectsApi.addProjectMember(projectId, data),

    onSuccess: async (member) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: projectMembersQueryKey(member.project_id),
        }),
        queryClient.invalidateQueries({
          queryKey: PROJECTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: projectDetailQueryKey(member.project_id),
        }),
      ]);
      toast.success("Project member added.");
    },
  });
}

// Remove a project member
export function useRemoveProjectMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      userId,
    }: {
      projectId: number;
      userId: number;
    }) => projectsApi.removeProjectMember(projectId, userId),

    onSuccess: async (member) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: projectMembersQueryKey(member.project_id),
        }),
        queryClient.invalidateQueries({
          queryKey: PROJECTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: projectDetailQueryKey(member.project_id),
        }),
      ]);
      toast.success("Project member removed.");
    },
  });
}

// Update a project member's ticket creation permission
export function useUpdateProjectMemberPermission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      userId,
      data,
    }: {
      projectId: number;
      userId: number;
      data: ProjectMemberPermissionUpdate;
    }) => projectsApi.updateProjectMemberPermission(projectId, userId, data),

    onSuccess: async (member) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: projectMembersQueryKey(member.project_id),
        }),
        queryClient.invalidateQueries({
          queryKey: PROJECTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: projectDetailQueryKey(member.project_id),
        }),
      ]);
      toast.success("Member ticket permission updated.");
    },
  });
}
// Upload a project-level attachment
export function useUploadProjectAttachment(projectId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) =>
      projectAttachmentsApi.uploadAttachment(projectId, file),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: projectAttachmentsQueryKey(projectId),
        }),
        queryClient.invalidateQueries({
          queryKey: projectOverviewQueryKey(projectId),
        }),
      ]);
      toast.success("Project attachment uploaded.");
    },
  });
}

// Delete a project-level attachment
export function useDeleteProjectAttachment(projectId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (attachmentId: number) =>
      projectAttachmentsApi.deleteAttachment(attachmentId),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: projectAttachmentsQueryKey(projectId),
        }),
        queryClient.invalidateQueries({
          queryKey: projectOverviewQueryKey(projectId),
        }),
      ]);
      toast.success("Project attachment deleted.");
    },
  });
}
