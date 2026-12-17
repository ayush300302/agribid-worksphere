"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { githubApi, type GitHubSimulatePayload } from "@/lib/api/github";

export const GITHUB_ACTIVITY_QUERY_KEY = ["github-activity"] as const;

export function useGitHubActivity(
  params: {
    project_id?: number;
    ticket_id?: number;
    event_type?: string;
    search?: string;
  } = {},
  enabled = true,
) {
  return useQuery({
    queryKey: [...GITHUB_ACTIVITY_QUERY_KEY, params],
    queryFn: () => githubApi.getActivity(params),
    enabled,
    staleTime: 20 * 1000,
    retry: false,
  });
}

export function useSimulateGitHubEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: GitHubSimulatePayload) => githubApi.simulateEvent(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: GITHUB_ACTIVITY_QUERY_KEY,
      });
      toast.success("GitHub event recorded.");
    },
  });
}
