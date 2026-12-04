"use client";

import { useQuery } from "@tanstack/react-query";
import { teamsApi } from "@/lib/api/teams";

export const TEAMS_QUERY_KEY = ["teams"] as const;

export function useTeams() {
  return useQuery({
    queryKey: TEAMS_QUERY_KEY,
    queryFn: teamsApi.getTeams,
    staleTime: 60 * 1000,
    retry: false,
  });
}
