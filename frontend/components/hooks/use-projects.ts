
import { useQuery } from "@tanstack/react-query";
import { projectsApi } from "@/lib/api/projects";

export const PROJECTS_QUERY_KEY = ["projects"] as const;

export const projectDetailQueryKey = (projectId: number) =>
  ["project", projectId] as const;

export const projectMembersQueryKey = (projectId: number) =>
  ["project-members", projectId] as const;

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
