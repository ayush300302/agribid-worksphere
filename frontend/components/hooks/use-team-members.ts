"use client";

import { useQuery } from "@tanstack/react-query";
import { teamsApi } from "@/lib/api/teams";

export function useTeamMembers(teamId: number) {
  return useQuery({
    queryKey: ["teams", teamId, "members"],
    queryFn: () => teamsApi.getTeamMembers(teamId),
    enabled: teamId > 0,
    staleTime: 60 * 1000,
    retry: false,
  });
}
