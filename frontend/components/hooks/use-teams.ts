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

export function useTeamPermissions(teamId: number, enabled = true) {
  return useQuery({
    queryKey: ["teams", teamId, "permissions"],
    queryFn: () => teamsApi.getTeamPermissions(teamId),
    enabled: enabled && teamId > 0,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useMyTeamPermission(teamId: number, enabled = true) {
  return useQuery({
    queryKey: ["teams", teamId, "my-permission"],
    queryFn: () => teamsApi.getMyTeamPermission(teamId),
    enabled: enabled && teamId > 0,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useEligibleTeamMembers(teamId: number, enabled = true) {
  return useQuery({
    queryKey: ["teams", teamId, "eligible-members"],
    queryFn: () => teamsApi.getEligibleTeamMembers(teamId),
    enabled: enabled && teamId > 0,
    staleTime: 30 * 1000,
    retry: false,
  });
}
