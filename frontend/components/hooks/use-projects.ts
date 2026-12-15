import { useQuery } from "@tanstack/react-query";
import { projectsApi } from "@/lib/api/projects";
import { projectAttachmentsApi } from "@/lib/api/project-attachments";

export const PROJECTS_QUERY_KEY = ["projects"] as const;

export const projectDetailQueryKey = (projectId: number) =>
  ["project", projectId] as const;

export const projectOverviewQueryKey = (projectId: number) =>
  ["project-overview", projectId] as const;

export const projectMembersQueryKey = (projectId: number) =>
  ["project-members", projectId] as const;

export const projectAttachmentsQueryKey = (projectId: number) =>
  ["project-attachments", projectId] as const;

// Fetch all active projects
export function useProjects() {
  return useQuery({
    queryKey: PROJECTS_QUERY_KEY,
    queryFn: projectsApi.getProjects,
    staleTime: 60 * 1000,
    retry: false,
  });
}

// Fetch a single project
export function useProject(projectId: number) {
  return useQuery({
    queryKey: projectDetailQueryKey(projectId),
    queryFn: () => projectsApi.getProjectById(projectId),
    enabled: projectId > 0,
    staleTime: 60 * 1000,
    retry: false,
  });
}

// Fetch project overview & statistics
export function useProjectOverview(projectId: number) {
  return useQuery({
    queryKey: projectOverviewQueryKey(projectId),
    queryFn: () => projectsApi.getProjectOverview(projectId),
    enabled: projectId > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}

// Fetch project members
export function useProjectMembers(projectId: number) {
  return useQuery({
    queryKey: projectMembersQueryKey(projectId),
    queryFn: () => projectsApi.getProjectMembers(projectId),
    enabled: projectId > 0,
    staleTime: 60 * 1000,
    retry: false,
  });
}

// Fetch project attachments
export function useProjectAttachments(projectId: number) {
  return useQuery({
    queryKey: projectAttachmentsQueryKey(projectId),
    queryFn: () => projectAttachmentsApi.getAttachments(projectId),
    enabled: projectId > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}
