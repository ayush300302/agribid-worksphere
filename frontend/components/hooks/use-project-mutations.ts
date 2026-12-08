
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  projectsApi,
  type ProjectCreate,
  type ProjectUpdate,
  type ProjectMemberCreate,
} from "@/lib/api/projects";

export const PROJECTS_QUERY_KEY = ["projects"] as const;

export const projectDetailQueryKey = (projectId: number) =>
  ["project", projectId] as const;

export const projectMembersQueryKey = (projectId: number) =>
  ["project-members", projectId] as const;

// Create a project
export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ProjectCreate) =>
      projectsApi.createProject(data),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: PROJECTS_QUERY_KEY,
      });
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
    },
  });
}

// Archive a project
export function useArchiveProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (projectId: number) =>
      projectsApi.archiveProject(projectId),

    onSuccess: async (project) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: PROJECTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: projectDetailQueryKey(project.id),
        }),
      ]);
    },
  });
}

// Restore an archived project
export function useRestoreProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (projectId: number) =>
      projectsApi.restoreProject(projectId),

    onSuccess: async (project) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: PROJECTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: projectDetailQueryKey(project.id),
        }),
      ]);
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
    },
  });
}
