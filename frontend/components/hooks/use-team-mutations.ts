
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  teamsApi,
  type TeamCreate,
  type TeamUpdate,
  type TeamMemberCreate,
  type TeamLeadUpdate,
} from "@/lib/api/teams";

import { TEAMS_QUERY_KEY } from "./use-teams";

// Create a team
export function useCreateTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TeamCreate) => teamsApi.createTeam(data),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: TEAMS_QUERY_KEY,
      });
    },
  });
}

// Update a team
export function useUpdateTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, data }: { teamId: number; data: TeamUpdate }) =>
      teamsApi.updateTeam(teamId, data),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TEAMS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "members"],
        }),
      ]);
    },
  });
}

// Add a team member
export function useAddTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      teamId,
      data,
    }: {
      teamId: number;
      data: TeamMemberCreate;
    }) => teamsApi.addTeamMember(teamId, data),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TEAMS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "members"],
        }),
      ]);
    },
  });
}

// Remove a team member
export function useRemoveTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, userId }: { teamId: number; userId: number }) =>
      teamsApi.removeTeamMember(teamId, userId),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TEAMS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "members"],
        }),
      ]);
    },
  });
}

// Assign a team lead
export function useAssignTeamLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ teamId, data }: { teamId: number; data: TeamLeadUpdate }) =>
      teamsApi.assignTeamLead(teamId, data),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: TEAMS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["teams", variables.teamId, "members"],
        }),
      ]);
    },
  });
}

// Archive a team
export function useArchiveTeam() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (teamId: number) => teamsApi.archiveTeam(teamId),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: TEAMS_QUERY_KEY,
      });
    },
  });
}
